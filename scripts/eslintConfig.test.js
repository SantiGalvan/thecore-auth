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

// Lint di un sorgente fittizio come se fosse un file di `src/`, così vale la config reale.
const lintSource = async (code) => {
  const [result] = await eslint.lintText(code, { filePath: 'src/eslintConfigFixture.jsx' });
  return result.messages;
};

const ruleIds = (messages) => messages.map((message) => message.ruleId);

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

  // `currentTime` esiste solo dentro un AudioWorklet: globals 15 la dava per definita in ogni file del
  // browser, e una variabile dimenticata passava il lint (#472).
  it('reports no-undef on an undeclared currentTime in a source file', async () => {
    const messages = await lintSource('export const isExpired = (exp) => exp < currentTime;\n');
    expect(ruleIds(messages)).toContain('no-undef');
  });

  // Senza eslint-plugin-react (#402) è lo scope analysis di eslint 10 a tracciare i riferimenti JSX:
  // questi test provano che la rimozione del plugin non perde nulla che conti.
  describe('JSX without eslint-plugin-react', () => {
    it('does not report no-unused-vars on a component imported and used only in JSX', async () => {
      const messages = await lintSource(
        "import Badge from './Badge.jsx';\n\nconst Card = () => <Badge />;\n\nexport default Card;\n",
      );
      expect(ruleIds(messages)).not.toContain('no-unused-vars');
    });

    it('reports no-unused-vars on an unused import', async () => {
      const messages = await lintSource(
        "import Badge from './Badge.jsx';\n\nconst Card = () => <div />;\n\nexport default Card;\n",
      );
      expect(ruleIds(messages)).toContain('no-unused-vars');
    });

    it('reports no-undef on a component used in JSX but never defined', async () => {
      const messages = await lintSource('const Card = () => <Missing />;\n\nexport default Card;\n');
      expect(ruleIds(messages)).toContain('no-undef');
    });

    it('activates no react/* rule on a source file', async () => {
      const config = await eslint.calculateConfigForFile('src/index.js');
      const reactRules = Object.keys(config.rules).filter(
        (rule) => rule.startsWith('react/') && severityOf(config, rule) !== 'off',
      );
      expect(reactRules).toEqual([]);
    });
  });
});
