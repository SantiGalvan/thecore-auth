// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readWorkflowSteps } from './workflowSteps.js';

const { workflow, stepIndex, step } = readWorkflowSteps('test.yml');

describe('test workflow of thecore-auth', () => {
  it('runs the linter after installing dependencies', () => {
    expect(stepIndex('npm run lint')).toBeGreaterThan(stepIndex('npm ci'));
  });

  it('lets a lint error fail the job', () => {
    // Un lint che non blocca farebbe sembrare verde una PR con errori di lint (#298).
    expect(step('npm run lint')).not.toMatch(/\|\|\s*true|set \+e/);
  });

  it('never lets a failing step continue or a later step run anyway', () => {
    // continue-on-error (step o job) o un `if:` (always(), failure()…) renderebbero verde il check
    // anche dopo uno step rosso.
    expect(workflow).not.toMatch(/continue-on-error/);
    expect(workflow).not.toMatch(/^\s+if:/m);
  });
});
