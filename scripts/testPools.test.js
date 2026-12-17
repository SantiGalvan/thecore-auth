// @vitest-environment node
import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import config from '../vite.config.js';

// Config contract test sui pool dei test (#418). I test di `src/` girano su vmForks, che crea jsdom una
// volta per worker; dentro un contesto vm `window.location` non è ridefinibile, così i file che lo
// stubbano restano su forks in un progetto a parte.
const ROOT = new URL('../', import.meta.url);
const project = (name) => config.test.projects.find((entry) => entry.test.name === name).test;

const srcTests = globSync('src/**/*.test.{js,jsx}', { cwd: ROOT }).sort();
const stubsLocation = (path) => /vi\.stubGlobal\(\s*['"]location['"]/.test(readFileSync(new URL(path, ROOT), 'utf8'));

it('runs on forks exactly the src tests that stub location', () => {
  // Lista nota: un file nuovo che stubba location va aggiunto al progetto src-forks.
  expect(srcTests.filter(stubsLocation)).toEqual([
    'src/pages/login/DefaultAutoLoginFallback.test.jsx',
    'src/test/sessionAutologin.test.jsx',
  ]);
  expect([...project('src-forks').include].sort()).toEqual(srcTests.filter(stubsLocation));
});

// Ambiente effettivo: quello del progetto, altrimenti quello ereditato dalla config radice (extends: true).
const environmentOf = (name) => project(name).environment ?? config.test.environment;

it('runs every other src test in jsdom on vmForks, one environment per worker', () => {
  expect(project('src')).toMatchObject({ include: ['src/**/*.test.{js,jsx}'], pool: 'vmForks' });
  expect(project('src').exclude).toEqual(project('src-forks').include);
  expect(environmentOf('src')).toBe('jsdom');
});

it('runs the src tests that stub location in jsdom on forks', () => {
  expect(project('src-forks').pool).toBe('forks');
  expect(environmentOf('src-forks')).toBe('jsdom');
});

it('runs the script and git hook tests in node', () => {
  expect(project('node')).toMatchObject({
    include: ['scripts/**/*.test.js', '.githooks/**/*.test.js'],
    environment: 'node',
  });
});
