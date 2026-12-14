// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Il workflow si legge come testo, come in publishWorkflow.test.js: niente parser YAML tra le
// dipendenze solo per questo test.
const workflow = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');

// Gli step in ordine: da ogni riga `- name:` del job fino alla successiva. Le righe di commento
// (che descrivono lo step seguente ma cadono in coda al blocco precedente) si tolgono prima.
const steps = workflow
  .replace(/^\s*#.*\n/gm, '')
  .split(/^ {6}- name: /m)
  .slice(1);

// Indice del primo step il cui `run` contiene `command`; uno step assente fa fallire il test.
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const stepIndex = (command) => {
  const index = steps.findIndex((s) => new RegExp(`run:[\\s\\S]*${escape(command)}`).test(s));
  if (index === -1) throw new Error(`no step running "${command}" in .github/workflows/test.yml`);
  return index;
};

describe('test workflow of thecore-auth', () => {
  it('runs the linter after installing dependencies', () => {
    expect(stepIndex('npm run lint')).toBeGreaterThan(stepIndex('npm ci'));
  });

  it('runs the tests with coverage after installing dependencies', () => {
    expect(stepIndex('npm run test:coverage')).toBeGreaterThan(stepIndex('npm ci'));
  });

  it('lets a lint error fail the job', () => {
    // Un lint che non blocca farebbe sembrare verde una PR con errori di lint (#298).
    expect(steps[stepIndex('npm run lint')]).not.toMatch(/\|\|\s*true|set \+e/);
  });

  it('never lets a failing step continue or a later step run anyway', () => {
    // continue-on-error (step o job) o un `if:` (always(), failure()…) renderebbero verde il check
    // anche dopo uno step rosso.
    expect(workflow).not.toMatch(/continue-on-error/);
    expect(workflow).not.toMatch(/^\s+if:/m);
  });
});
