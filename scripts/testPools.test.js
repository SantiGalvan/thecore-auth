// @vitest-environment node
import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import config from '../vite.config.js';

// Config contract test sui pool dei test (#418). I test di `src/` girano su vmForks, che crea jsdom una
// volta per worker; dentro un contesto vm `window.location` non è ridefinibile, così i file che lo
// stubbano restano su forks in un progetto a parte.
const ROOT = new URL('../', import.meta.url);
const testOptions = (name) => config.test.projects.find((entry) => entry.test.name === name).test;
// Ambiente effettivo: quello del progetto, altrimenti quello ereditato dalla config radice (extends: true).
const environmentOf = (name) => testOptions(name).environment ?? config.test.environment;

const srcTests = globSync('src/**/*.test.{js,jsx}', { cwd: ROOT }).sort();
// Ridefinire location fallisce nel contesto vm sia con vi.stubGlobal sia con Object.defineProperty.
const REDEFINES_LOCATION = [/vi\.stubGlobal\(\s*['"]location['"]/, /defineProperty\(\s*window\s*,\s*['"]location['"]/];
const stubsLocation = (path) => {
  const text = readFileSync(new URL(path, ROOT), 'utf8');
  return REDEFINES_LOCATION.some((pattern) => pattern.test(text));
};

it('runs on forks exactly the src tests that stub location', () => {
  // Lista nota: un file nuovo che stubba location va aggiunto qui e a SRC_FORKS_TESTS in vite.config.js.
  expect(srcTests.filter(stubsLocation)).toEqual([
    'src/pages/login/DefaultAutoLoginFallback.test.jsx',
    'src/test/sessionAutologin.test.jsx',
  ]);
  expect([...testOptions('src-forks').include].sort()).toEqual(srcTests.filter(stubsLocation));
});

it('runs every other src test in jsdom on vmForks', () => {
  expect(testOptions('src')).toMatchObject({ include: ['src/**/*.test.{js,jsx}'], pool: 'vmForks' });
  expect(testOptions('src').exclude).toEqual(testOptions('src-forks').include);
  expect(environmentOf('src')).toBe('jsdom');
});

it('runs the src tests that stub location in jsdom on forks', () => {
  expect(testOptions('src-forks').pool).toBe('forks');
  expect(environmentOf('src-forks')).toBe('jsdom');
});

it('runs the script and git hook tests in node', () => {
  expect(testOptions('node')).toMatchObject({
    include: ['scripts/**/*.test.js', '.githooks/**/*.test.js'],
    environment: 'node',
  });
});
