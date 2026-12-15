// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readWorkflowSteps } from './workflowSteps.js';

const { steps, stepIndex, step, namedIndex, named } = readWorkflowSteps('supply-chain-report.yml');

const SBOM = 'npm run --silent sbom:runtime';
const VERIFY = 'npm run --silent sbom:verify';
const UPLOAD = 'Upload runtime SBOM';
const SUMMARY = 'GITHUB_STEP_SUMMARY';

describe('supply-chain report workflow of thecore-auth', () => {
  it.each(['audit:runtime', 'licence-check'])('keeps "%s" report-only', (check) => {
    // ADR 0007: audit e licence check non bloccano la PR.
    expect(step(check)).toMatch(/^\s+continue-on-error: true$/m);
  });

  it('passes the VEX file of the repository to the audit (ADR 0011)', () => {
    expect(step('audit:runtime')).toMatch(/npm run --silent audit:runtime -- --vex vex\.cdx\.json/);
  });

  it('writes the runtime SBOM with its versioned name and a sha256sum .sha256 next to it', () => {
    const sbom = step(SBOM);
    expect(sbom).toMatch(/VERSION=\$\(node -p "require\('\.\/package\.json'\)\.version"\)/);
    expect(sbom).toMatch(/SBOM="thecore-auth-\$VERSION\.cdx\.json"/);
    expect(sbom).toMatch(/npm run --silent sbom:runtime -- --out "\$SBOM"/);
    expect(sbom).toMatch(/sha256sum "\$SBOM" > "\$SBOM\.sha256"/);
    expect(stepIndex(SBOM)).toBeGreaterThan(stepIndex('npm ci'));
  });

  it('verifies the SBOM after writing it and lets a failure fail the job', () => {
    // Integrità dell'SBOM bloccante: un SBOM rotto emerge sulla PR, non al rilascio (ADR 0008).
    expect(stepIndex(VERIFY)).toBeGreaterThan(stepIndex(SBOM));
    expect(step(VERIFY)).toMatch(/npm run --silent sbom:verify -- "\$SBOM"/);
    expect(step(VERIFY)).not.toMatch(/continue-on-error|\|\|\s*true|set \+e/);
    expect(step(SBOM)).not.toMatch(/continue-on-error|\|\|\s*true|set \+e/);
  });

  it('uploads the verified SBOM and its .sha256 as the sbom artifact for 30 days', () => {
    const upload = named(UPLOAD);
    expect(namedIndex(UPLOAD)).toBeGreaterThan(stepIndex(VERIFY));
    expect(upload).toMatch(/uses: actions\/upload-artifact@v\d+/);
    expect(upload).toMatch(/name: sbom$/m);
    expect(upload).toMatch(/^\s+\$\{\{ env\.SBOM \}\}$/m);
    expect(upload).toMatch(/^\s+\$\{\{ env\.SBOM \}\}\.sha256$/m);
    expect(upload).toMatch(/retention-days: 30$/m);
    expect(upload).toMatch(/if-no-files-found: error$/m);
  });

  it('runs only the job summary after a failed step', () => {
    // Un `if:` sull'upload caricherebbe un SBOM non verificato.
    const conditional = steps.filter((s) => /^\s+if:/m.test(s));
    expect(conditional).toEqual([step(SUMMARY)]);
    expect(conditional[0]).toMatch(/^\s+if: always\(\)$/m);
  });
});
