#!/usr/bin/env node
// Licence check delle Runtime dependency: legge un SBOM CycloneDX e una policy JSON e fallisce
// su ogni pacchetto la cui licenza non è consentita (deny by default).
//
// Uso: node scripts/licenceCheck.js [--dir <dir>] [--sbom <path>] [--policy <path>] [--report <path>]
// Senza --sbom genera l'SBOM runtime del repo (scripts/runtimeSbom.js); senza --policy usa
// licence-policy.json nella root del repo. Con --dir l'SBOM si genera da <dir> invece che dal repo (la
// fresh resolution, scripts/freshResolution.js); la policy resta quella del repo.
// Con --report scrive anche un report JSON (scripts/writeReport.js) con ogni Runtime dependency, la sua
// licenza, il verdetto e il motivo, sia quando passa sia quando trova violazioni. Un input non
// leggibile non scrive nessun report.
// Exit code: 0 conforme, 1 violazioni, 2 policy non valida, 3 SBOM non leggibile, 4 report non
// scrivibile.
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import semver from 'semver';
import { buildRuntimeSbom } from './runtimeSbom.js';
import { writeReport } from './writeReport.js';

const EXIT_VIOLATIONS = 1;
const EXIT_INVALID_POLICY = 2;
const EXIT_INVALID_SBOM = 3;

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_POLICY = fileURLToPath(new URL('../licence-policy.json', import.meta.url));

const { values } = parseArgs({
  options: {
    dir: { type: 'string' },
    sbom: { type: 'string' },
    policy: { type: 'string' },
    report: { type: 'string' },
  },
});

// Esce con `code` stampando il messaggio su stderr.
const fail = (code, message) => {
  console.error(message);
  process.exit(code);
};

// Legge un file JSON; su errore esce con `code` nominando il file.
const readJson = (path, code, label) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return fail(code, `${label}: cannot read ${path} (${error.message})`);
  }
};

// Parser di espressioni SPDX a discesa ricorsiva. Precedenza: WITH > AND > OR; gli operatori
// sono accettati anche in minuscolo. WITH viene giudicato sulla licenza base, quindi l'eccezione
// SPDX (es. LLVM-exception) è scartata. Un'espressione malformata lancia un errore.
const parseExpression = (text) => {
  const tokens = text.match(/\(|\)|[^\s()]+/g) ?? [];
  let pos = 0;
  const peekOperator = (op) => tokens[pos]?.toUpperCase() === op;
  const expect = (token) => {
    if (tokens[pos] !== token) throw new Error(`expected "${token}"`);
    pos++;
  };
  const parseAtom = () => {
    if (tokens[pos] === '(') {
      pos++;
      const inner = parseOr();
      expect(')');
      return inner;
    }
    const token = tokens[pos++];
    if (!token || token === ')' || ['AND', 'OR', 'WITH'].includes(token.toUpperCase())) {
      throw new Error('expected a licence id');
    }
    if (peekOperator('WITH')) {
      pos++;
      if (!tokens[pos] || tokens[pos] === '(' || tokens[pos] === ')') throw new Error('expected an exception id');
      pos++;
    }
    return { id: token };
  };
  const parseList = (op, parseItem) => {
    const items = [parseItem()];
    while (peekOperator(op)) {
      pos++;
      items.push(parseItem());
    }
    return items.length === 1 ? items[0] : { op, items };
  };
  const parseAnd = () => parseList('AND', parseAtom);
  const parseOr = () => parseList('OR', parseAnd);
  const tree = parseOr();
  if (pos !== tokens.length) throw new Error(`unexpected "${tokens[pos]}"`);
  return tree;
};

// Una voce CycloneDX porta un id SPDX, un nome libero (che resta una foglia) o un'espressione SPDX.
const entryText = (entry) => entry.expression ?? entry.license?.id ?? entry.license?.name;
const entryTree = (entry) => (entry.expression ? parseExpression(entry.expression) : { id: entryText(entry) });

// Gli id SPDX non distinguono maiuscole e minuscole: `mit` è MIT.
const sameLicence = (a, b) => a.toUpperCase() === b.toUpperCase();

// Una voce di never_excepted che finisce con `-*` indica una famiglia: `GPL-*` copre GPL-2.0-only,
// GPL-3.0-or-later e il nome nudo GPL, non LGPL-3.0-only.
const matchesPattern = (pattern, licence) => {
  if (!pattern.endsWith('-*')) return sameLicence(pattern, licence);
  const family = pattern.slice(0, -2).toUpperCase();
  const upper = licence.toUpperCase();
  return upper === family || upper.startsWith(`${family}-`);
};
const isNeverExcepted = (policy, licence) => policy.never_excepted.some((p) => matchesPattern(p, licence));
const isAllowed = (policy, licence) => policy.allowed.some((a) => sameLicence(a, licence));

// Data di oggi in UTC (YYYY-MM-DD): un'eccezione resta valida fino al giorno di `expires` incluso.
const today = new Date().toISOString().slice(0, 10);

// L'eccezione che copre questa licenza per questo pacchetto (e versione, se ha un range).
const findException = (policy, component, licence) =>
  policy.exceptions.find(
    (e) =>
      e.package === component.name &&
      sameLicence(e.licence, licence) &&
      (e.version === undefined || semver.satisfies(component.version, e.version)),
  );

// Un giudizio dice se la licenza è conforme e perché, anche quando passa: il report lo riporta.
const accept = (reason) => ({ ok: true, reasons: [reason] });
const reject = (reason) => ({ ok: false, reasons: [reason] });

// Giudica una singola licenza: never_excepted vince su tutto, poi l'allowlist, poi le eccezioni.
const judgeLicence = (policy, component, licence) => {
  if (isNeverExcepted(policy, licence)) return reject(`${licence}: never excepted`);
  if (isAllowed(policy, licence)) return accept(`${licence}: in the allowlist`);
  const exception = findException(policy, component, licence);
  if (!exception) return reject(`${licence}: not in the allowlist`);
  return exception.expires < today
    ? reject(`${licence}: exception expired on ${exception.expires}`)
    : accept(`${licence}: exception valid until ${exception.expires} (${exception.note})`);
};

// Giudica un nodo dell'espressione. I motivi sono solo quelli che decidono l'esito: di un OR conforme
// la prima alternativa conforme, di un AND non conforme i soli termini rifiutati.
const evaluate = (policy, component, node) => {
  if (!node.op) return judgeLicence(policy, component, node.id);
  const results = node.items.map((item) => evaluate(policy, component, item));
  const reasonsOf = (judgements) => judgements.flatMap((judgement) => judgement.reasons);
  if (node.op === 'OR') return results.find((r) => r.ok) ?? { ok: false, reasons: reasonsOf(results) };
  const ok = results.every((r) => r.ok);
  return { ok, reasons: reasonsOf(results.filter((r) => r.ok === ok)) };
};

// Giudica un componente dell'SBOM: una voce di licenza vuota vale come licenza mancante.
const judgeComponent = (policy, component) => {
  const entries = component.licenses ?? [];
  if (entries.length === 0 || !entries.every(entryText)) return reject('no licence declared');
  let tree;
  try {
    // Più voci nello stesso componente valgono tutte insieme: le trattiamo come AND.
    tree = { op: 'AND', items: entries.map(entryTree) };
  } catch (error) {
    return reject(`invalid SPDX expression (${error.message})`);
  }
  return evaluate(policy, component, tree);
};

// Una data ISO (YYYY-MM-DD) che esiste davvero: 2999-02-30 non passa. Una data non valida
// (2999-13-45) va scartata prima di toISOString(), che altrimenti lancia un RangeError.
const isIsoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

// Restituisce l'elenco degli errori della policy: vuoto se è valida.
const validatePolicy = (policy) => {
  const errors = [];
  const isStringList = (value) => Array.isArray(value) && value.every(isNonEmptyString);
  for (const key of ['allowed', 'never_excepted']) {
    if (!isStringList(policy?.[key])) errors.push(`"${key}" must be a list of SPDX ids`);
  }
  if (!Array.isArray(policy?.exceptions)) errors.push('"exceptions" must be a list');
  if (errors.length > 0) return errors;

  for (const licence of policy.allowed) {
    if (isNeverExcepted(policy, licence)) errors.push(`allowed licence ${licence} is never excepted`);
  }
  policy.exceptions.forEach((e, index) => {
    const where = `exceptions[${index}]${isNonEmptyString(e?.package) ? ` (${e.package})` : ''}`;
    if (!isNonEmptyString(e?.package)) errors.push(`${where}: "package" is required`);
    if (!isNonEmptyString(e?.licence)) errors.push(`${where}: "licence" is required`);
    else if (isNeverExcepted(policy, e.licence)) errors.push(`${where}: licence ${e.licence} is never excepted`);
    if (!isNonEmptyString(e?.note)) errors.push(`${where}: "note" is required`);
    if (!isIsoDate(e?.expires)) errors.push(`${where}: "expires" must be an ISO date (YYYY-MM-DD)`);
    if (e?.version !== undefined && semver.validRange(e.version) === null) {
      errors.push(`${where}: "version" is not a valid semver range`);
    }
  });
  return errors;
};

const policyPath = values.policy ?? DEFAULT_POLICY;
const policy = readJson(policyPath, EXIT_INVALID_POLICY, 'Invalid licence policy');
const policyErrors = validatePolicy(policy);
if (policyErrors.length > 0) {
  fail(EXIT_INVALID_POLICY, [`Invalid licence policy ${policyPath}:`, ...policyErrors.map((e) => `  - ${e}`)].join('\n'));
}

// L'SBOM viene letto solo dopo aver validato la policy: una policy rotta si segnala per prima.
const loadDefaultSbom = () => {
  try {
    return buildRuntimeSbom(values.dir ?? REPO_ROOT);
  } catch (error) {
    return fail(EXIT_INVALID_SBOM, `Invalid SBOM: ${error.message}`);
  }
};
const sbomLabel = values.sbom ?? `the runtime SBOM of ${values.dir ?? 'the repository'}`;
const sbom = values.sbom ? readJson(values.sbom, EXIT_INVALID_SBOM, 'Invalid SBOM') : loadDefaultSbom();
if (!Array.isArray(sbom?.components)) fail(EXIT_INVALID_SBOM, `Invalid SBOM: ${sbomLabel} has no "components" list`);
const components = sbom.components;

const judgedPackages = components.map((c) => {
  const { ok, reasons } = judgeComponent(policy, c);
  return {
    package: c.name,
    version: c.version,
    licence: (c.licenses ?? []).map(entryText).filter(Boolean).join(' AND ') || null,
    verdict: ok ? 'compliant' : 'violation',
    reason: [...new Set(reasons)].join('; '),
  };
});
const violations = judgedPackages.filter(({ verdict }) => verdict === 'violation');

writeReport(values.report, {
  result: violations.length === 0 ? 'passed' : 'failed',
  runtimeDependencies: components.length,
  packages: judgedPackages,
});

if (violations.length === 0) {
  console.log(`Licence check passed: ${components.length} runtime dependencies comply with the policy.`);
  process.exit(0);
}
fail(
  EXIT_VIOLATIONS,
  [
    `Licence check failed: ${violations.length} of ${components.length} runtime dependencies violate the policy.`,
    ...violations.map((v) => `  ✗ ${v.package}@${v.version} — licence: ${v.licence ?? '(none)'} — ${v.reason}`),
  ].join('\n'),
);
