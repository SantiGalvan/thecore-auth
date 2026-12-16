#!/usr/bin/env node
// Licence check delle Runtime dependency: legge un SBOM CycloneDX e una policy JSON e fallisce
// su ogni pacchetto la cui licenza non è consentita (deny by default).
//
// Uso: node scripts/licenceCheck.js [--sbom <path>] [--policy <path>]
// Senza --sbom genera l'SBOM runtime del repo (scripts/runtimeSbom.js); senza --policy usa
// licence-policy.json nella root del repo.
// Exit code: 0 conforme, 1 violazioni, 2 policy non valida, 3 SBOM non leggibile.
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import semver from 'semver';
import { buildRuntimeSbom } from './runtimeSbom.js';

const EXIT_VIOLATIONS = 1;
const EXIT_INVALID_POLICY = 2;
const EXIT_INVALID_SBOM = 3;

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_POLICY = fileURLToPath(new URL('../licence-policy.json', import.meta.url));

const { values } = parseArgs({ options: { sbom: { type: 'string' }, policy: { type: 'string' } } });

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

// Giudica una singola licenza: never_excepted vince su tutto, poi l'allowlist, poi le eccezioni.
const judgeLicence = (policy, component, licence) => {
  if (isNeverExcepted(policy, licence)) return [`${licence}: never excepted`];
  if (isAllowed(policy, licence)) return [];
  const exception = findException(policy, component, licence);
  if (!exception) return [`${licence}: not in the allowlist`];
  return exception.expires < today ? [`${licence}: exception expired on ${exception.expires}`] : [];
};

// Restituisce l'elenco dei motivi di fallimento: vuoto se il nodo è conforme.
const evaluate = (policy, component, node) => {
  if (!node.op) return judgeLicence(policy, component, node.id);
  const results = node.items.map((item) => evaluate(policy, component, item));
  if (node.op === 'OR') return results.some((r) => r.length === 0) ? [] : results.flat();
  return results.flat();
};

// Giudica un componente dell'SBOM: una voce di licenza vuota vale come licenza mancante.
const judgeComponent = (policy, component) => {
  const entries = component.licenses ?? [];
  if (entries.length === 0 || !entries.every(entryText)) return ['no licence declared'];
  let tree;
  try {
    // Più voci nello stesso componente valgono tutte insieme: le trattiamo come AND.
    tree = { op: 'AND', items: entries.map(entryTree) };
  } catch (error) {
    return [`invalid SPDX expression (${error.message})`];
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
    return buildRuntimeSbom(REPO_ROOT);
  } catch (error) {
    return fail(EXIT_INVALID_SBOM, `Invalid SBOM: ${error.message}`);
  }
};
const sbomLabel = values.sbom ?? 'the runtime SBOM of the repository';
const sbom = values.sbom ? readJson(values.sbom, EXIT_INVALID_SBOM, 'Invalid SBOM') : loadDefaultSbom();
if (!Array.isArray(sbom?.components)) fail(EXIT_INVALID_SBOM, `Invalid SBOM: ${sbomLabel} has no "components" list`);
const components = sbom.components;

const violations = components.flatMap((c) => {
  const reasons = judgeComponent(policy, c);
  if (reasons.length === 0) return [];
  const licence = (c.licenses ?? []).map(entryText).filter(Boolean).join(' AND ') || '(none)';
  return [{ ref: `${c.name}@${c.version}`, licence, reason: [...new Set(reasons)].join('; ') }];
});

if (violations.length === 0) {
  console.log(`Licence check passed: ${components.length} runtime dependencies comply with the policy.`);
  process.exit(0);
}
fail(
  EXIT_VIOLATIONS,
  [
    `Licence check failed: ${violations.length} of ${components.length} runtime dependencies violate the policy.`,
    ...violations.map((v) => `  ✗ ${v.ref} — licence: ${v.licence} — ${v.reason}`),
  ].join('\n'),
);
