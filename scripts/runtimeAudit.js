#!/usr/bin/env node
// Audit delle Runtime dependency: legge il report di `npm audit --json` e l'SBOM runtime e fallisce
// su ogni advisory high o critical di un pacchetto runtime.
//
// Non usa `npm audit --omit=dev`: npm marca `dev` ogni pacchetto che sta anche nelle devDependencies
// (axios, jwt-decode, react-icons, react-router-dom) e con lui i suoi transitivi, quindi l'audit
// filtrato da npm ne salta la maggior parte. Qui l'audit gira sull'albero completo e si tengono
// i pacchetti che stanno nell'SBOM runtime (lo stesso perimetro del licence check).
//
// Uso: node scripts/runtimeAudit.js [--audit <path>] [--sbom <path>]
// Senza --audit esegue `npm audit --json` nel repo; senza --sbom genera l'SBOM runtime del repo.
// Exit code: 0 nessun advisory high/critical, 1 advisory trovati, 3 audit o SBOM non leggibili.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildRuntimeSbom, packagePath } from './runtimeSbom.js';

const EXIT_FINDINGS = 1;
const EXIT_INPUT_ERROR = 3;

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

// Le severità che fanno fallire l'audit, come `npm audit --audit-level=high`.
const BLOCKING_SEVERITIES = new Set(['high', 'critical']);

const { values } = parseArgs({ options: { audit: { type: 'string' }, sbom: { type: 'string' } } });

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

// Senza --sbom: l'SBOM runtime del repo, come nel licence check.
const loadDefaultSbom = () => {
  try {
    return buildRuntimeSbom(REPO_ROOT);
  } catch (error) {
    return fail(EXIT_INPUT_ERROR, `Invalid SBOM: ${error.message}`);
  }
};

// Senza --audit: `npm audit --json` sull'albero completo del repo. npm esce con un codice non zero
// quando trova advisory, quindi conta solo lo stdout; un report rotto finisce nei controlli sotto.
const loadDefaultAudit = () => {
  const result = spawnSync('npm', ['audit', '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  try {
    return JSON.parse(result.stdout);
  } catch {
    return fail(EXIT_INPUT_ERROR, `Invalid audit report: npm audit printed no JSON (${result.stderr || result.error?.message})`);
  }
};

const sbomLabel = values.sbom ?? 'the runtime SBOM of the repository';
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

// Componente runtime per percorso in node_modules: due versioni dello stesso pacchetto restano distinte.
const runtimeByPath = new Map(components.map((c) => [packagePath(c), c]));

// Gli advisory propri (le voci oggetto di `via`) dei pacchetti runtime. Una voce stringa dice solo che
// il pacchetto eredita il problema da una sua dipendenza, che è runtime a sua volta e compare da sé.
const findings = Object.values(audit.vulnerabilities).flatMap((vulnerability) =>
  vulnerability.nodes
    .filter((path) => runtimeByPath.has(path))
    .flatMap((path) =>
      vulnerability.via
        .filter((via) => typeof via === 'object' && BLOCKING_SEVERITIES.has(via.severity))
        .map((via) => ({ component: runtimeByPath.get(path), advisory: via })),
    ),
);

if (findings.length === 0) {
  console.log(`Audit passed: no high or critical advisory in ${components.length} runtime dependencies.`);
  process.exit(0);
}
fail(
  EXIT_FINDINGS,
  [
    `Audit failed: ${findings.length} high or critical advisories in runtime dependencies.`,
    ...findings.map(
      ({ component, advisory }) =>
        `  ✗ ${component.name}@${component.version} — ${advisory.severity}: ${advisory.title} — ${advisory.url}`,
    ),
  ].join('\n'),
);
