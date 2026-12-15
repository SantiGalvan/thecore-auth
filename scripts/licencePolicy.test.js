// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCRIPT_TIMEOUTS } from './scriptTestTimeouts.js';

// Genera l'SBOM runtime con `npm sbom`: sotto il carico della coverage supera i 5 s di default (#365).
vi.setConfig(SCRIPT_TIMEOUTS);

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LICENCE_CHECK = fileURLToPath(new URL('./licenceCheck.js', import.meta.url));
const RUNTIME_SBOM = fileURLToPath(new URL('./runtimeSbom.js', import.meta.url));
const RUNTIME_AUDIT = fileURLToPath(new URL('./runtimeAudit.js', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

// Il runtime tree reale serve npm: questi test girano sul repo, non su fixture.
const run = (script, args = []) => spawnSync('node', [script, ...args], { cwd: ROOT, encoding: 'utf8' });

describe('licence policy of thecore-auth', () => {
  it('is valid and accepts the current runtime tree with its defaults', () => {
    const { status, stdout, stderr } = run(LICENCE_CHECK);

    expect(stderr).toBe('');
    expect(status).toBe(0);
    expect(stdout).toContain('Licence check passed');
  });

  const policy = JSON.parse(readFileSync(new URL('../licence-policy.json', import.meta.url), 'utf8'));

  it('starts with no exceptions', () => {
    expect(policy.exceptions).toEqual([]);
  });

  it('never excepts the GPL, AGPL, SSPL and BUSL families', () => {
    expect(policy.never_excepted).toEqual(expect.arrayContaining(['GPL-*', 'AGPL-*', 'SSPL-*', 'BUSL-*']));
  });

  it('is run by the licence-check npm script', () => {
    expect(pkg.scripts['licence-check']).toBe('node ./scripts/licenceCheck.js');
  });
});

describe('runtime SBOM of thecore-auth', () => {
  const sbom = JSON.parse(run(RUNTIME_SBOM).stdout);
  const names = sbom.components.map((c) => c.name);

  it('covers every dependency and peer dependency of package.json', () => {
    const declared = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.peerDependencies)];

    expect(names).toEqual(expect.arrayContaining(declared));
  });

  it('covers transitive packages that npm sbom --omit=dev leaves out', () => {
    // tslib arriva da sileo → motion; follow-redirects da axios.
    expect(names).toEqual(expect.arrayContaining(['tslib', 'follow-redirects']));
  });

  it('leaves out the devDependencies', () => {
    expect(names).not.toEqual(expect.arrayContaining(['vitest']));
    expect(names).not.toContain('eslint');
  });
});

describe('VEX file of thecore-auth', () => {
  const vex = JSON.parse(readFileSync(new URL('../vex.cdx.json', import.meta.url), 'utf8'));

  it('is a CycloneDX 1.5 document about thecore-auth', () => {
    expect(vex.bomFormat).toBe('CycloneDX');
    expect(vex.specVersion).toBe('1.5');
    expect(vex.metadata.component.name).toBe('thecore-auth');
  });

  it('starts with no statements (ADR 0011)', () => {
    expect(vex.vulnerabilities).toEqual([]);
  });

  it('is read by the audit by default and passes on the current runtime tree', () => {
    // Un report di npm audit pulito al posto della rete: qui conta che SBOM e VEX di default siano validi.
    const dir = mkdtempSync(join(tmpdir(), 'vex-document-'));
    try {
      const audit = join(dir, 'audit.json');
      writeFileSync(audit, JSON.stringify({ auditReportVersion: 2, vulnerabilities: {} }));

      const { status, stdout, stderr } = run(RUNTIME_AUDIT, ['--audit', audit]);

      expect(stderr).toBe('');
      expect(status).toBe(0);
      expect(stdout).toContain('Audit passed');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
