// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Il workflow si legge come testo: niente parser YAML tra le dipendenze solo per questo test.
const workflow = readFileSync(new URL('../.github/workflows/publish.yml', import.meta.url), 'utf8');

// Gli step in ordine: da ogni riga `- name:` del job fino alla successiva. Le righe di commento
// (che descrivono lo step seguente ma cadono in coda al blocco precedente) si tolgono prima.
const steps = workflow
  .replace(/^\s*#.*\n/gm, '')
  .split(/^ {6}- name: /m)
  .slice(1);

// Indice del primo step il cui `run` (anche multilinea) contiene `command`; uno step assente fa
// fallire il test.
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const stepIndex = (command) => {
  const index = steps.findIndex((s) => new RegExp(`run:[\\s\\S]*${escape(command)}`).test(s));
  if (index === -1) throw new Error(`no step running "${command}" in .github/workflows/publish.yml`);
  return index;
};
const step = (command) => steps[stepIndex(command)];

describe('publish workflow of thecore-auth', () => {
  it('publishes to npm with provenance', () => {
    expect(step('npm publish')).toMatch(/run: npm publish .*--provenance/);
  });

  it('grants the permissions for provenance and the GitHub Release', () => {
    expect(workflow).toMatch(/^permissions:\n(?: {2}.+\n)*? {2}id-token: write$/m);
    expect(workflow).toMatch(/^permissions:\n(?: {2}.+\n)*? {2}contents: write$/m);
  });

  it.each(['npm run --silent audit:runtime', 'npm run --silent licence-check'])(
    'runs "%s" after install and before tests, build and publish',
    (gate) => {
      const index = stepIndex(gate);
      expect(index).toBeGreaterThan(stepIndex('npm install'));
      expect(index).toBeLessThan(stepIndex('npm test'));
      expect(index).toBeLessThan(stepIndex('npm run build'));
      expect(index).toBeLessThan(stepIndex('npm publish'));
    },
  );

  it.each(['audit:runtime', 'licence-check'])('lets a failing "%s" stop the workflow', (gate) => {
    // Un gate che non blocca lascerebbe arrivare su npm una versione vulnerabile o con licenze vietate.
    expect(step(gate)).not.toMatch(/\|\|\s*true|set \+e/);
  });

  it('never lets a failing step continue or a later step run anyway', () => {
    // continue-on-error (step o job) o un `if:` (always(), failure()…) farebbero arrivare al publish
    // anche dopo un gate rosso.
    expect(workflow).not.toMatch(/continue-on-error/);
    expect(workflow).not.toMatch(/^\s+if:/m);
  });

  it('keeps running the tests before the build', () => {
    expect(stepIndex('npm test')).toBeLessThan(stepIndex('npm run build'));
  });

  it('writes the runtime SBOM after install and before the gates', () => {
    const index = stepIndex('npm run --silent sbom:runtime');
    expect(step('npm run --silent sbom:runtime')).toMatch(/--out sbom\.cdx\.json/);
    expect(index).toBeGreaterThan(stepIndex('npm install'));
    expect(index).toBeLessThan(stepIndex('audit:runtime'));
    expect(index).toBeLessThan(stepIndex('licence-check'));
  });

  it.each(['audit:runtime', 'licence-check'])('runs "%s" on the same SBOM file attached to the Release', (gate) => {
    expect(step(gate)).toMatch(/-- --sbom sbom\.cdx\.json/);
  });

  it('attaches the runtime SBOM to a GitHub Release for the version tag after publishing', () => {
    const release = step('gh release create');
    expect(stepIndex('gh release create')).toBeGreaterThan(stepIndex('npm publish'));
    expect(release).toMatch(/gh release create "v\$VERSION"/);
    expect(release).toMatch(/sbom\.cdx\.json/);
  });
});
