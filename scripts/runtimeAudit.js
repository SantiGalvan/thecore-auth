#!/usr/bin/env node
// Audit delle Runtime dependency: legge il report di `npm audit --json`, l'SBOM runtime e il file VEX
// e fallisce su ogni advisory di un pacchetto runtime, di qualsiasi severità, che nessuno statement
// VEX valido copre (ADR 0011).
//
// Non usa `npm audit --omit=dev`: npm marca `dev` ogni pacchetto che sta anche nelle devDependencies
// (oggi react-router-dom, dipendenza condivisa) e con lui i suoi transitivi, quindi l'audit
// filtrato da npm ne salta la maggior parte. Qui l'audit gira sull'albero completo e si tengono
// i pacchetti che stanno nell'SBOM runtime (lo stesso perimetro del licence check).
//
// Il file VEX (CycloneDX) si controlla come la licence policy: uno statement scaduto, o senza
// justification, detail o scadenza `thecore:expires`, fa fallire l'audit anche se non copre nulla.
// Un advisory è coperto solo da uno statement valido in stato not_affected o false_positive, con lo
// stesso id GHSA e un `affects` che nomina il pacchetto (purl `pkg:npm/<nome>`, con o senza versione).
//
// I `nodes` di npm audit sono percorsi in node_modules: il lockfile li traduce in `name@version`, la
// chiave con cui si cercano i componenti dell'SBOM runtime (npm 11 non vi scrive più i percorsi, #405).
//
// Accanto a un pacchetto transitivo l'output nomina le dipendenze di package.json che lo portano
// (`react-router@7.1.3 (via react-router-dom)`): sono quelle il cui range si può alzare (#498).
//
// Uso: node scripts/runtimeAudit.js [--dir <dir>] [--audit <path>] [--sbom <path>] [--vex <path>]
//      [--lock <path>] [--report <path>]
// Senza --audit esegue `npm audit --json` nel repo; senza --sbom genera l'SBOM runtime del repo;
// senza --vex usa vex.cdx.json nella root del repo; senza --lock usa package-lock.json del repo.
// Con --dir quei tre default vengono tutti da <dir> invece che dal repo (la fresh resolution,
// scripts/freshResolution.js); il file VEX resta quello del repo.
// SBOM, audit e lockfile devono venire dallo stesso albero: con un SBOM di una release passata serve
// anche il lockfile di quella release, o i pacchetti cambiati di versione non si ritrovano.
// Con --report scrive anche un report JSON (scripts/writeReport.js), sia quando passa sia quando trova
// problemi: ogni advisory runtime, coperto o no, e gli statement VEX applicati. Un input non leggibile
// non scrive nessun report.
// Exit code: 0 nessun advisory scoperto e VEX valido, 1 advisory scoperti o statement VEX non validi,
// 3 audit, SBOM, file VEX o lockfile non leggibili, o un nodo dell'audit assente dal lockfile,
// 4 report non scrivibile.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildRuntimeSbom, componentKey, declaredOrigins, lockEntryKey } from './runtimeSbom.js';
import { writeReport } from './writeReport.js';

const EXIT_FINDINGS = 1;
const EXIT_INPUT_ERROR = 3;

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_VEX = fileURLToPath(new URL('../vex.cdx.json', import.meta.url));

// Valori di analysis.state e analysis.justification ammessi da CycloneDX 1.5.
const VEX_STATES = new Set([
  'resolved',
  'resolved_with_pedigree',
  'exploitable',
  'in_triage',
  'false_positive',
  'not_affected',
]);
const VEX_JUSTIFICATIONS = new Set([
  'code_not_present',
  'code_not_reachable',
  'requires_configuration',
  'requires_dependency',
  'requires_environment',
  'protected_by_compiler',
  'protected_at_runtime',
  'protected_at_perimeter',
  'protected_by_mitigating_control',
]);
// Solo questi stati dicono che l'advisory non si applica: gli altri lo lasciano scoperto.
const CLEARING_STATES = new Set(['not_affected', 'false_positive']);
const EXPIRES_PROPERTY = 'thecore:expires';

const { values } = parseArgs({
  options: {
    dir: { type: 'string' },
    audit: { type: 'string' },
    sbom: { type: 'string' },
    vex: { type: 'string' },
    lock: { type: 'string' },
    report: { type: 'string' },
  },
});

// Il progetto da giudicare, da cui vengono SBOM, audit e lockfile non passati a parte.
const projectDir = values.dir ?? REPO_ROOT;

// Esce con `code` stampando il messaggio su stderr.
const fail = (code, message) => {
  console.error(message);
  process.exit(code);
};

const readJson = (path, label) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return fail(EXIT_INPUT_ERROR, `${label}: cannot read ${path} (${error.message})`);
  }
};

// Senza --sbom: l'SBOM runtime del progetto, come nel licence check.
const loadDefaultSbom = () => {
  try {
    return buildRuntimeSbom(projectDir);
  } catch (error) {
    return fail(EXIT_INPUT_ERROR, `Invalid SBOM: ${error.message}`);
  }
};

// Senza --audit: `npm audit --json` sull'albero completo del progetto. npm esce con un codice non zero
// quando trova advisory, quindi conta solo lo stdout; un report rotto finisce nei controlli sotto.
const loadDefaultAudit = () => {
  const result = spawnSync('npm', ['audit', '--json'], {
    cwd: projectDir,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  try {
    return JSON.parse(result.stdout);
  } catch {
    return fail(EXIT_INPUT_ERROR, `Invalid audit report: npm audit printed no JSON (${result.stderr || result.error?.message})`);
  }
};

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

// Una data ISO (YYYY-MM-DD) che esiste davvero: 2999-02-30 non passa. Una data impossibile come
// 2999-13-45 dà una Invalid Date, su cui toISOString lancerebbe: si scarta prima.
const isIsoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

// Data di oggi in UTC (YYYY-MM-DD): uno statement resta valido fino al giorno di scadenza incluso.
const today = new Date().toISOString().slice(0, 10);

// Un purl npm (`pkg:npm/axios@1.7.9`, `pkg:npm/%40scope/lib`) diviso in nome e versione opzionale,
// entrambi decodificati come vuole la specifica purl. Qualifier (`?…`) e subpath (`#…`) non servono
// al confronto e si scartano.
const parseNpmPurl = (ref) => {
  if (typeof ref !== 'string' || !ref.startsWith('pkg:npm/')) return undefined;
  const body = ref.slice('pkg:npm/'.length).split(/[?#]/)[0];
  const at = body.lastIndexOf('@');
  const [rawName, rawVersion] = at > 0 ? [body.slice(0, at), body.slice(at + 1)] : [body, undefined];
  try {
    const name = decodeURIComponent(rawName);
    const version = rawVersion === undefined ? undefined : decodeURIComponent(rawVersion);
    return name === '' ? undefined : { name, version };
  } catch {
    return undefined;
  }
};

const expiresOf = (statement) =>
  Array.isArray(statement.properties)
    ? statement.properties.find((p) => p?.name === EXPIRES_PROPERTY)?.value
    : undefined;

// Restituisce gli errori di uno statement VEX: vuoto se è valido e non scaduto.
const validateStatement = (statement) => {
  if (typeof statement !== 'object' || statement === null || Array.isArray(statement)) {
    return ['must be an object'];
  }
  const errors = [];
  if (!isNonEmptyString(statement.id)) errors.push('"id" must name the advisory');
  const affects = statement.affects;
  if (!Array.isArray(affects) || affects.length === 0 || !affects.every((a) => parseNpmPurl(a?.ref))) {
    errors.push('"affects" must list the package as npm purls (pkg:npm/<name>[@<version>])');
  }
  const analysis = statement.analysis ?? {};
  if (!VEX_STATES.has(analysis.state)) errors.push('"analysis.state" must be a CycloneDX state');
  if (!VEX_JUSTIFICATIONS.has(analysis.justification)) {
    errors.push('"analysis.justification" must be a CycloneDX justification');
  }
  if (!isNonEmptyString(analysis.detail)) errors.push('"analysis.detail" is required');
  const expires = expiresOf(statement);
  if (!isIsoDate(expires)) errors.push(`"${EXPIRES_PROPERTY}" must be an ISO date (YYYY-MM-DD)`);
  else if (expires < today) errors.push(`expired on ${expires}: review it again`);
  return errors;
};

// Il file VEX si legge per primo, come la licence policy: un file rotto si segnala prima dell'audit.
const vexPath = values.vex ?? DEFAULT_VEX;
const vex = readJson(vexPath, 'Invalid VEX');
if (vex?.bomFormat !== 'CycloneDX') fail(EXIT_INPUT_ERROR, `Invalid VEX: ${vexPath} is not a CycloneDX document`);
if (!Array.isArray(vex.vulnerabilities)) fail(EXIT_INPUT_ERROR, `Invalid VEX: ${vexPath} has no "vulnerabilities" list`);

// Un solo passaggio: ogni statement finisce tra i validi o tra i problemi, con il suo indice.
const validStatements = [];
const statementProblems = [];
vex.vulnerabilities.forEach((statement, index) => {
  const errors = validateStatement(statement);
  if (errors.length === 0) {
    validStatements.push(statement);
    return;
  }
  const label = isNonEmptyString(statement?.id) ? ` (${statement.id})` : '';
  statementProblems.push(`vulnerabilities[${index}]${label}: ${errors.join('; ')}`);
});

// L'id GHSA di un advisory di npm audit: l'ultimo segmento del suo url.
const advisoryId = (advisory) => (typeof advisory.url === 'string' ? advisory.url.split('/').pop() : undefined);

// Lo statement valido che dice che questo advisory non tocca questo componente, se c'è.
const coveringStatement = (component, advisory) =>
  validStatements.find(
    (statement) =>
      CLEARING_STATES.has(statement.analysis.state) &&
      statement.id === advisoryId(advisory) &&
      statement.affects.some(({ ref }) => {
        const purl = parseNpmPurl(ref);
        return purl.name === component.name && (purl.version === undefined || purl.version === component.version);
      }),
  );

const sbomLabel = values.sbom ?? `the runtime SBOM of ${values.dir ?? 'the repository'}`;
const sbom = values.sbom ? readJson(values.sbom, 'Invalid SBOM') : loadDefaultSbom();
if (!Array.isArray(sbom?.components)) fail(EXIT_INPUT_ERROR, `Invalid SBOM: ${sbomLabel} has no "components" list`);
const components = sbom.components;

// Quando npm audit non riesce a interrogare il registry scrive `error` al posto di `vulnerabilities`:
// non è un audit pulito, quindi non deve passare.
const audit = values.audit ? readJson(values.audit, 'Invalid audit report') : loadDefaultAudit();
if (audit?.error) fail(EXIT_INPUT_ERROR, `Invalid audit report: npm audit failed (${audit.error.summary ?? audit.error.code})`);
if (typeof audit?.vulnerabilities !== 'object' || audit.vulnerabilities === null) {
  fail(EXIT_INPUT_ERROR, 'Invalid audit report: no "vulnerabilities" object');
}
// Una voce senza le liste `nodes` e `via` è un report rotto, non un advisory: esce con 3, non con 1.
const malformed = Object.entries(audit.vulnerabilities).find(
  ([, v]) => !Array.isArray(v?.nodes) || !Array.isArray(v?.via),
);
if (malformed) fail(EXIT_INPUT_ERROR, `Invalid audit report: entry "${malformed[0]}" has no "nodes" or "via" list`);

// Componente runtime per `name@version`: due versioni dello stesso pacchetto restano distinte.
const runtimeByKey = new Map(components.map((c) => [componentKey(c), c]));

const lockPath = values.lock ?? join(projectDir, 'package-lock.json');
const lockPackages = readJson(lockPath, 'Invalid lockfile')?.packages;
if (typeof lockPackages !== 'object' || lockPackages === null) {
  fail(EXIT_INPUT_ERROR, `Invalid lockfile: ${lockPath} has no "packages" object`);
}
// Un nodo che il lockfile non conosce vuol dire audit e lockfile di alberi diversi: non si indovina.
const unknownNode = Object.values(audit.vulnerabilities)
  .flatMap((v) => v.nodes)
  .find((path) => lockEntryKey(lockPackages, path) === undefined);
if (unknownNode) fail(EXIT_INPUT_ERROR, `Invalid audit report: node ${unknownNode} is not in ${lockPath}`);
const runtimeComponentAt = (path) => runtimeByKey.get(lockEntryKey(lockPackages, path));

// Gli advisory propri (le voci oggetto di `via`) dei pacchetti runtime, di ogni severità. Una voce
// stringa dice solo che il pacchetto eredita il problema da una sua dipendenza, che è runtime a sua
// volta e compare da sé.
const advisories = Object.values(audit.vulnerabilities).flatMap((vulnerability) =>
  vulnerability.nodes
    .map(runtimeComponentAt)
    .filter(Boolean)
    .flatMap((component) =>
      vulnerability.via
        .filter((via) => typeof via === 'object' && via !== null)
        .map((via) => ({ component, advisory: via, statement: coveringStatement(component, via) })),
    ),
);
const findings = advisories.filter(({ statement }) => !statement);
const covered = advisories.filter(({ statement }) => statement);

const passed = findings.length === 0 && statementProblems.length === 0;

// Due copie installate della stessa versione danno lo stesso advisory due volte: nel report, che
// identifica i pacchetti per nome e versione e non per percorso, compare una volta sola.
const reportedAdvisories = new Map(
  advisories.map(({ component, advisory, statement }) => [
    `${advisory.url} ${componentKey(component)}`,
    {
      id: advisoryId(advisory),
      package: component.name,
      version: component.version,
      severity: advisory.severity,
      title: advisory.title,
      url: advisory.url,
      coveredByVex: statement !== undefined,
    },
  ]),
);
const appliedStatements = [...new Set(covered.map(({ statement }) => statement))];
writeReport(values.report, {
  result: passed ? 'passed' : 'failed',
  runtimeDependencies: components.length,
  advisories: [...reportedAdvisories.values()],
  vexStatementsApplied: appliedStatements.map((statement) => ({
    id: statement.id,
    affects: statement.affects.map(({ ref }) => ref),
    state: statement.analysis.state,
    justification: statement.analysis.justification,
    detail: statement.analysis.detail,
    expires: expiresOf(statement),
  })),
  invalidVexStatements: statementProblems,
});

const origins = declaredOrigins(lockPackages);
const viaOrigins = (component) => {
  const names = origins.get(componentKey(component));
  return names ? ` (via ${[...names].join(', ')})` : '';
};
const formatAdvisory = ({ component, advisory }) =>
  `${component.name}@${component.version}${viaOrigins(component)} — ${advisory.severity}: ${advisory.title} — ${advisory.url}`;
const coveredLines = covered.map(
  (entry) => `  ✓ ${formatAdvisory(entry)} — covered by VEX ${entry.statement.id}: ${entry.statement.analysis.state}`,
);

if (passed) {
  console.log(
    [
      `Audit passed: no advisory without a valid VEX statement in ${components.length} runtime dependencies.`,
      ...coveredLines,
    ].join('\n'),
  );
  process.exit(0);
}
fail(
  EXIT_FINDINGS,
  [
    `Audit failed: ${findings.length} advisories without a valid VEX statement in runtime dependencies, ` +
      `${statementProblems.length} invalid VEX statements in ${vexPath}.`,
    ...findings.map((entry) => `  ✗ ${formatAdvisory(entry)}`),
    ...statementProblems.map((problem) => `  ✗ VEX ${problem}`),
    ...coveredLines,
  ].join('\n'),
);
