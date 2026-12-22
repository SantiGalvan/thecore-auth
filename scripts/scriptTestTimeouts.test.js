// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Config contract test sul budget di timeout dei test di script (#365). Si leggono tutti i test di
// `scripts/`, così anche un test nuovo che lancia npm o carica ESLint è coperto.
const DIR = new URL('./', import.meta.url);
const SELF = basename(fileURLToPath(import.meta.url));
// Questo file cita le stesse parole che cerca: resta fuori dalla scansione.
const testFiles = readdirSync(DIR).filter((name) => name.endsWith('.test.js') && name !== SELF);
const source = (name) => readFileSync(new URL(name, DIR), 'utf8');

// Un test lancia npm quando genera l'SBOM runtime (`runtimeSbom.js` chiama `npm sbom`) o quando lancia npm
// direttamente o tramite `readmeMetrics.js` (#494); carica tutti i plugin quando importa ESLint, in modo statico o dinamico. Sono i lavori che
// sotto `npm run test:coverage` superano i 5 s.
const SLOW_WORK = [/runtimeSbom\.js/, /readmeMetrics\.js/, /spawnSync\(\s*['"]npm['"]/, /from ['"]eslint['"]/, /import\(\s*['"]eslint['"]\s*\)/];
const isSlowScriptTest = (text) => SLOW_WORK.some((pattern) => pattern.test(text));
const appliesBudget = (text) => /vi\.setConfig\(SCRIPT_TIMEOUTS\)/.test(text);

const slow = testFiles.filter((name) => isSlowScriptTest(source(name))).sort();

it('finds the script tests that run npm or load ESLint', () => {
  // Lista nota: se cambia, va deciso se il file nuovo paga davvero il lavoro lento.
  expect(slow).toEqual([
    'eslintConfig.test.js',
    'licencePolicy.test.js',
    'readmeMetrics.test.js',
    'runtimeSbom.test.js',
    'sbomVerify.test.js',
  ]);
});

describe.each(slow)('%s', (name) => {
  it('applies the script test timeout budget', () => {
    expect(appliesBudget(source(name))).toBe(true);
  });
});

it('leaves every other script test on the default timeouts', () => {
  // Gli unit test restano a 5 s: un test bloccato fallisce presto.
  const others = testFiles.filter((name) => !slow.includes(name));

  expect(others.filter((name) => appliesBudget(source(name)))).toEqual([]);
});
