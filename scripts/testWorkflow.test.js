// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readWorkflowSteps } from './workflowSteps.js';

const { workflow, steps, stepIndex, step, namedIndex, named } = readWorkflowSteps('test.yml');

const TESTS = 'npm run test:coverage';
const SUMMARY = 'npm run --silent test-report:summary';
const UPLOAD = 'Upload test reports';
const SIZE_CHECK = 'npm run size-check';

describe('test workflow of thecore-auth', () => {
  it('runs the linter after installing dependencies', () => {
    expect(stepIndex('npm run lint')).toBeGreaterThan(stepIndex('npm ci'));
  });

  it('lets a lint error fail the job', () => {
    // Un lint che non blocca farebbe sembrare verde una PR con errori di lint (#298).
    expect(step('npm run lint')).not.toMatch(/\|\|\s*true|set \+e/);
  });

  it('runs the tests with coverage after the linter', () => {
    expect(stepIndex(TESTS)).toBeGreaterThan(stepIndex('npm run lint'));
  });

  it('adds the JUnit reporter on the command line of the coverage step', () => {
    // Solo da riga di comando: un `npm test` locale non scrive report (ADR 0008, decisione 6).
    expect(step(TESTS)).toMatch(
      /run: npm run test:coverage -- --reporter=default --reporter=junit --outputFile\.junit=reports\/junit\.xml$/m,
    );
  });

  // Il size check gira nel job `test`, il check richiesto dal ruleset di main (#426, ADR 0013).
  it('runs the size check of the recommended setup in the test job, after the tests', () => {
    expect(stepIndex(SIZE_CHECK)).toBeGreaterThan(stepIndex(TESTS));
    expect(step(SIZE_CHECK)).toMatch(/run: npm run size-check$/m);
    // `test` è l'unico job: lo step non può essere finito in un altro.
    expect(workflow.split(/^jobs:\n/m)[1].match(/^ {2}\S+:$/gm)).toEqual(['  test:']);
  });

  it('uploads the test-reports artifact for 30 days after the tests', () => {
    const upload = named(UPLOAD);
    expect(namedIndex(UPLOAD)).toBeGreaterThan(stepIndex(TESTS));
    expect(upload).toMatch(/uses: actions\/upload-artifact@v\d+/);
    expect(upload).toMatch(/name: test-reports$/m);
    expect(upload).toMatch(/^\s+reports\/junit\.xml$/m);
    expect(upload).toMatch(/^\s+coverage\/$/m);
    expect(upload).toMatch(/retention-days: 30$/m);
  });

  it('writes the test report summary to the job summary after the tests', () => {
    expect(stepIndex(SUMMARY)).toBeGreaterThan(stepIndex(TESTS));
    expect(step(SUMMARY)).toMatch(
      /npm run --silent test-report:summary -- --junit reports\/junit\.xml --coverage coverage\/coverage-summary\.json >> "\$GITHUB_STEP_SUMMARY"/,
    );
  });

  it('runs only the report upload and the summary after a failed step', () => {
    // Un `if:` su altri step (o un if diverso da always()) potrebbe far proseguire la run dopo un
    // gate rosso; i due step di report non cambiano l'esito del job.
    const conditional = steps.filter((s) => /^\s+if:/m.test(s));
    expect(conditional).toEqual([named(UPLOAD), step(SUMMARY)]);
    for (const s of conditional) expect(s).toMatch(/^\s+if: always\(\)$/m);
  });

  it('never lets a failing step continue', () => {
    // continue-on-error (step o job) renderebbe verde il check anche dopo uno step rosso.
    expect(workflow).not.toMatch(/continue-on-error/);
  });
});

describe('test report configuration', () => {
  const viteConfig = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');

  it('writes the coverage summary next to the other coverage reports', () => {
    expect(viteConfig).toMatch(/reporter: \[[^\]]*'json-summary'[^\]]*\]/);
  });

  it('writes the coverage reports also when a test fails', () => {
    // Senza reportOnFailure una run rossa non scrive coverage/ e l'artifact resta senza coverage.
    expect(viteConfig).toMatch(/^\s+reportOnFailure: true,$/m);
  });

  it('keeps the JUnit reporter out of the vitest configuration', () => {
    expect(viteConfig).not.toMatch(/junit/);
  });

  it.each(['reports/junit.xml', 'coverage/coverage-summary.json'])('keeps %s out of git', (path) => {
    expect(spawnSync('git', ['check-ignore', '--no-index', '-q', path]).status).toBe(0);
  });
});
