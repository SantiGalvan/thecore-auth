// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./runtimeAudit.js', import.meta.url));

let dir;

// Un componente dell'SBOM runtime, con il percorso in node_modules che npm registra.
const component = (name, version, path = `node_modules/${name}`) => ({
  type: 'library',
  name,
  version,
  properties: [{ name: 'cdx:npm:package:path', value: path }],
});

// Una voce di `npm audit --json` (auditReportVersion 2) con un advisory proprio.
const vulnerability = (name, severity, { path = `node_modules/${name}`, title = `${name} is broken` } = {}) => ({
  name,
  severity,
  isDirect: false,
  via: [
    {
      source: 1,
      name,
      dependency: name,
      title,
      url: `https://github.com/advisories/GHSA-${name}`,
      severity,
      range: '<99.0.0',
    },
  ],
  effects: [],
  range: '<99.0.0',
  nodes: [path],
  fixAvailable: true,
});

const run = ({ components, vulnerabilities = {}, audit }) => {
  const sbomPath = join(dir, 'sbom.json');
  const auditPath = join(dir, 'audit.json');
  writeFileSync(
    sbomPath,
    JSON.stringify({
      bomFormat: 'CycloneDX',
      specVersion: '1.5',
      metadata: { component: { type: 'library', name: 'root-app', version: '0.0.1' } },
      components,
    }),
  );
  writeFileSync(auditPath, audit ?? JSON.stringify({ auditReportVersion: 2, vulnerabilities }));
  const result = spawnSync('node', [SCRIPT, '--audit', auditPath, '--sbom', sbomPath], { encoding: 'utf8' });
  return { status: result.status, output: result.stdout + result.stderr };
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'runtime-audit-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('runtime audit CLI', () => {
  it('passes when no runtime dependency has an advisory', () => {
    const { status, output } = run({ components: [component('axios', '1.7.9'), component('sileo', '0.1.4')] });

    expect(status).toBe(0);
    expect(output).toContain('2 runtime dependencies');
  });

  it('fails on a high advisory of a runtime dependency, naming package, version, severity and advisory', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9'), component('sileo', '0.1.4')],
      vulnerabilities: { axios: vulnerability('axios', 'high', { title: 'Axios SSRF' }) },
    });

    expect(status).toBe(1);
    expect(output).toContain('axios@1.7.9');
    expect(output).toContain('high');
    expect(output).toContain('Axios SSRF');
    expect(output).toContain('https://github.com/advisories/GHSA-axios');
    expect(output).not.toContain('sileo');
  });

  it('ignores advisories of dev-only packages, which are not in the runtime SBOM', () => {
    const { status } = run({
      components: [component('axios', '1.7.9')],
      vulnerabilities: { vite: vulnerability('vite', 'critical') },
    });

    expect(status).toBe(0);
  });

  it('ignores low and moderate advisories of runtime dependencies', () => {
    const { status } = run({
      components: [component('axios', '1.7.9'), component('sileo', '0.1.4')],
      vulnerabilities: { axios: vulnerability('axios', 'moderate'), sileo: vulnerability('sileo', 'low') },
    });

    expect(status).toBe(0);
  });

  it('fails on a critical advisory of a transitive runtime dependency', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9'), component('follow-redirects', '1.15.6')],
      vulnerabilities: { 'follow-redirects': vulnerability('follow-redirects', 'critical') },
    });

    expect(status).toBe(1);
    expect(output).toContain('follow-redirects@1.15.6 — critical');
  });

  it('fails with exit code 3 when the audit report is not JSON', () => {
    const { status, output } = run({ components: [component('axios', '1.7.9')], audit: 'not json' });

    expect(status).toBe(3);
    expect(output).toContain('Invalid audit report');
  });

  it('fails with exit code 3 and the npm message when npm audit could not run', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9')],
      audit: JSON.stringify({ error: { code: 'ENOTFOUND', summary: 'request to registry.npmjs.org failed' } }),
    });

    expect(status).toBe(3);
    expect(output).toContain('request to registry.npmjs.org failed');
  });

  it('fails with exit code 3 when the SBOM has no components list', () => {
    const { status, output } = run({ components: undefined });

    expect(status).toBe(3);
    expect(output).toContain('Invalid SBOM');
  });
});
