// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { SCRIPT_TIMEOUTS } from './scriptTestTimeouts.js';

// Carica ESLint con tutti i plugin: sotto il carico della coverage supera i 5 s di default (#365).
vi.setConfig(SCRIPT_TIMEOUTS);

// La config si verifica tramite la Node API di ESLint, non leggendone il testo: conta quello che
// `npm run lint` ignora davvero.
const root = fileURLToPath(new URL('..', import.meta.url));
const eslint = new ESLint({ cwd: root });

// Regole React Compiler di eslint-plugin-react-hooks 7: `src/` è allineato (#351), quindi tornano al
// livello error del preset recommended.
const compilerRules = [
  'static-components',
  'use-memo',
  'preserve-manual-memoization',
  'immutability',
  'globals',
  'refs',
  'set-state-in-effect',
  'error-boundaries',
  'purity',
  'set-state-in-render',
  'config',
  'gating',
];

// Severità effettiva di una regola, normalizzata alla stringa ("off" | "warn" | "error").
const severityOf = (config, rule) => {
  const entry = config.rules[rule];
  const level = Array.isArray(entry) ? entry[0] : entry;
  return ['off', 'warn', 'error'][level] ?? level;
};

describe('ESLint config of thecore-auth', () => {
  it.each(['dist/thecore-auth.esm.js', 'coverage/prettify.js'])('ignores the generated file "%s"', async (file) => {
    expect(await eslint.isPathIgnored(file)).toBe(true);
  });

  it('still lints the source files', async () => {
    expect(await eslint.isPathIgnored('src/index.js')).toBe(false);
  });

  describe('react-hooks rules on a source file', () => {
    it.each(compilerRules)('reports the React Compiler rule "%s" as an error', async (rule) => {
      const config = await eslint.calculateConfigForFile('src/index.js');
      expect(severityOf(config, `react-hooks/${rule}`)).toBe('error');
    });

    it('keeps rules-of-hooks as an error', async () => {
      const config = await eslint.calculateConfigForFile('src/index.js');
      expect(severityOf(config, 'react-hooks/rules-of-hooks')).toBe('error');
    });
  });
});
