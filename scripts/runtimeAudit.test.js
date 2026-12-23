// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./runtimeAudit.js', import.meta.url));

let dir;

// Un componente dell'SBOM runtime nella forma di npm 11: `bom-ref` è `name@version` e non c'è il
// percorso in node_modules (#405). Il percorso `path` finisce nel lockfile del fixture.
const component = (name, version, path = `node_modules/${name}`) => ({
  'bom-ref': `${name}@${version}`,
  type: 'library',
  name,
  version,
  path,
});

// Un pacchetto installato solo per lo sviluppo: sta nel lockfile ma non nell'SBOM runtime.
const devPackage = (name, version, path = `node_modules/${name}`) => ({ name, version, path });

// Il componente come lo scrive npm 10: `bom-ref` e proprietà con il percorso in node_modules.
const npm10Component = ({ name, version, path }) => ({
  'bom-ref': path,
  type: 'library',
  name,
  version,
  properties: [{ name: 'cdx:npm:package:path', value: path }],
});

// Una voce di `npm audit --json` (auditReportVersion 2) con un advisory proprio.
const vulnerability = (
  name,
  severity,
  { path = `node_modules/${name}`, title = `${name} is broken`, id = `GHSA-${name}` } = {},
) => ({
  name,
  severity,
  isDirect: false,
  via: [
    {
      source: 1,
      name,
      dependency: name,
      title,
      url: `https://github.com/advisories/${id}`,
      severity,
      range: '<99.0.0',
    },
  ],
  effects: [],
  range: '<99.0.0',
  nodes: [path],
  fixAvailable: true,
});

// Uno statement CycloneDX VEX valido che copre l'advisory GHSA-<name> di `pkg:npm/<name>`.
const statement = (name, overrides = {}) => ({
  id: `GHSA-${name}`,
  source: { name: 'GitHub', url: `https://github.com/advisories/GHSA-${name}` },
  affects: [{ ref: `pkg:npm/${name}` }],
  analysis: {
    state: 'not_affected',
    justification: 'code_not_reachable',
    detail: `thecore-auth never calls the vulnerable code of ${name}.`,
  },
  properties: [{ name: 'thecore:expires', value: '2999-12-31' }],
  ...overrides,
});

const vexDocument = (statements = []) =>
  JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.5', version: 1, vulnerabilities: statements });

// Il lockfile del fixture: un pacchetto per ogni componente runtime e ogni pacchetto solo dev, al suo
// percorso in node_modules.
const lockDocument = (packages) =>
  JSON.stringify({
    name: 'root-app',
    version: '0.0.1',
    lockfileVersion: 3,
    packages: {
      '': { name: 'root-app', version: '0.0.1' },
      ...Object.fromEntries(packages.map(({ path, version }) => [path, { version }])),
    },
  });

const run = ({ components, devPackages = [], vulnerabilities = {}, audit, statements, vex, lock, npm10 = false, report }) => {
  const sbomPath = join(dir, 'sbom.json');
  const auditPath = join(dir, 'audit.json');
  const vexPath = join(dir, 'vex.cdx.json');
  const lockPath = join(dir, 'package-lock.json');
  writeFileSync(vexPath, vex ?? vexDocument(statements));
  writeFileSync(lockPath, lock ?? lockDocument([...(components ?? []), ...devPackages]));
  // Nell'SBOM di npm 11 il percorso non c'è: si toglie dal componente del fixture.
  const sbomComponents = components?.map((c) =>
    npm10 ? npm10Component(c) : Object.fromEntries(Object.entries(c).filter(([key]) => key !== 'path')),
  );
  writeFileSync(
    sbomPath,
    JSON.stringify({
      bomFormat: 'CycloneDX',
      specVersion: '1.5',
      metadata: { component: { type: 'library', name: 'root-app', version: '0.0.1' } },
      components: sbomComponents,
    }),
  );
  writeFileSync(auditPath, audit ?? JSON.stringify({ auditReportVersion: 2, vulnerabilities }));
  const args = ['--audit', auditPath, '--sbom', sbomPath, '--vex', vexPath, '--lock', lockPath];
  if (report) args.push('--report', report);
  const result = spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
  return { status: result.status, output: result.stdout + result.stderr };
};

// Come `run`, ma con --report: aggiunge il testo del report e il suo contenuto, se è stato scritto.
const runWithReport = (options) => {
  const path = join(dir, 'report.json');
  const result = run({ ...options, report: path });
  const text = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
  return { ...result, text, report: text && JSON.parse(text) };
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
      devPackages: [devPackage('vite', '6.0.0')],
      vulnerabilities: { vite: vulnerability('vite', 'critical') },
    });

    expect(status).toBe(0);
  });

  it('fails on low and moderate advisories of runtime dependencies too (ADR 0011)', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9'), component('sileo', '0.1.4')],
      vulnerabilities: { axios: vulnerability('axios', 'moderate'), sileo: vulnerability('sileo', 'low') },
    });

    expect(status).toBe(1);
    expect(output).toContain('axios@1.7.9 — moderate');
    expect(output).toContain('sileo@0.1.4 — low');
  });

  it('ignores advisories of any severity on dev-only packages', () => {
    const { status } = run({
      components: [component('axios', '1.7.9')],
      devPackages: [devPackage('vite', '6.0.0'), devPackage('eslint', '9.0.0')],
      vulnerabilities: { vite: vulnerability('vite', 'low'), eslint: vulnerability('eslint', 'moderate') },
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

  it('judges each installed copy of a package on its own: an advisory of the dev-only copy does not count', () => {
    // npm elenca in `nodes` solo le copie nel range vulnerabile: qui la 1.x di primo livello, solo dev.
    const { status } = run({
      components: [component('axios', '1.7.9'), component('qs', '6.13.0', 'node_modules/axios/node_modules/qs')],
      devPackages: [devPackage('qs', '1.0.0')],
      vulnerabilities: { qs: vulnerability('qs', 'high', { path: 'node_modules/qs' }) },
    });

    expect(status).toBe(0);
  });

  it('judges a nested copy of a runtime package through the lockfile, though the SBOM has no paths (#405)', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9'), component('qs', '6.13.0', 'node_modules/axios/node_modules/qs')],
      devPackages: [devPackage('qs', '1.0.0')],
      vulnerabilities: { qs: vulnerability('qs', 'high', { path: 'node_modules/axios/node_modules/qs' }) },
    });

    expect(status).toBe(1);
    expect(output).toContain('qs@6.13.0 — high');
  });

  it('reads a runtime SBOM generated by npm 10, whose components carry their node_modules path', () => {
    const { status, output } = run({
      npm10: true,
      components: [component('axios', '1.7.9'), component('follow-redirects', '1.15.6')],
      vulnerabilities: { 'follow-redirects': vulnerability('follow-redirects', 'critical') },
    });

    expect(status).toBe(1);
    expect(output).toContain('follow-redirects@1.15.6 — critical');
  });

  it('fails with exit code 3 when an audit node is not in package-lock.json', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9')],
      vulnerabilities: { ghost: vulnerability('ghost', 'low') },
    });

    expect(status).toBe(3);
    expect(output).toContain('node_modules/ghost');
  });

  it('fails with exit code 3 when package-lock.json is not JSON', () => {
    const { status, output } = run({ components: [component('axios', '1.7.9')], lock: 'not json' });

    expect(status).toBe(3);
    expect(output).toContain('Invalid lockfile');
  });

  it('reports an inherited problem once, on the package that carries the advisory', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9'), component('form-data', '4.0.1')],
      vulnerabilities: {
        axios: { ...vulnerability('axios', 'critical'), via: ['form-data'] },
        'form-data': vulnerability('form-data', 'critical', { title: 'Unsafe boundary' }),
      },
    });

    expect(status).toBe(1);
    expect(output).toContain('form-data@4.0.1 — critical: Unsafe boundary');
    expect(output).not.toContain('axios@');
  });

  it('passes an advisory covered by a valid, unexpired VEX statement and says which statement covers it', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9')],
      vulnerabilities: { axios: vulnerability('axios', 'moderate') },
      statements: [statement('axios')],
    });

    expect(status).toBe(0);
    expect(output).toContain('Audit passed');
    expect(output).toContain('axios@1.7.9 — moderate');
    expect(output).toContain('GHSA-axios: not_affected');
  });

  it('accepts a statement pinned to the installed version and a false_positive state', () => {
    const { status } = run({
      components: [component('axios', '1.7.9')],
      vulnerabilities: { axios: vulnerability('axios', 'high') },
      statements: [
        statement('axios', {
          affects: [{ ref: 'pkg:npm/axios@1.7.9' }],
          analysis: { state: 'false_positive', justification: 'code_not_present', detail: 'Not shipped.' },
        }),
      ],
    });

    expect(status).toBe(0);
  });

  it('matches a scoped package written with an encoded @ in its purl', () => {
    const { status } = run({
      components: [component('@scope/lib', '1.0.0')],
      vulnerabilities: { '@scope/lib': vulnerability('@scope/lib', 'low', { id: 'GHSA-scope-lib' }) },
      statements: [statement('@scope/lib', { id: 'GHSA-scope-lib', affects: [{ ref: 'pkg:npm/%40scope/lib@1.0.0' }] })],
    });

    expect(status).toBe(0);
  });

  it('matches a version written with encoded characters in its purl', () => {
    const { status } = run({
      components: [component('axios', '1.7.9+build')],
      vulnerabilities: { axios: vulnerability('axios', 'low') },
      statements: [statement('axios', { affects: [{ ref: 'pkg:npm/axios@1.7.9%2Bbuild' }] })],
    });

    expect(status).toBe(0);
  });

  it.each([
    ['another version', { affects: [{ ref: 'pkg:npm/axios@1.8.0' }] }],
    ['another package', { affects: [{ ref: 'pkg:npm/sileo' }] }],
    ['another advisory', { id: 'GHSA-other' }],
    ['a state that does not clear it', { analysis: { state: 'exploitable', justification: 'requires_environment', detail: 'Fix pending.' } }],
  ])('does not cover an advisory with a statement for %s', (_label, overrides) => {
    const { status, output } = run({
      components: [component('axios', '1.7.9'), component('sileo', '0.1.4')],
      vulnerabilities: { axios: vulnerability('axios', 'low') },
      statements: [statement('axios', overrides)],
    });

    expect(status).toBe(1);
    expect(output).toContain('axios@1.7.9 — low');
  });

  it('fails on an expired statement and names it, even when it covers no current advisory', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9')],
      statements: [statement('axios', { properties: [{ name: 'thecore:expires', value: '2000-01-01' }] })],
    });

    expect(status).toBe(1);
    expect(output).toContain('GHSA-axios');
    expect(output).toContain('expired on 2000-01-01');
  });

  it('does not let an expired statement cover its advisory', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9')],
      vulnerabilities: { axios: vulnerability('axios', 'moderate') },
      statements: [statement('axios', { properties: [{ name: 'thecore:expires', value: '2000-01-01' }] })],
    });

    expect(status).toBe(1);
    expect(output).toContain('axios@1.7.9 — moderate');
  });

  it.each([
    ['no justification', { analysis: { state: 'not_affected', detail: 'Unused.' } }, '"analysis.justification"'],
    ['an unknown justification', { analysis: { state: 'not_affected', justification: 'trust_me', detail: 'Unused.' } }, '"analysis.justification"'],
    ['no detail', { analysis: { state: 'not_affected', justification: 'code_not_reachable' } }, '"analysis.detail"'],
    ['a blank detail', { analysis: { state: 'not_affected', justification: 'code_not_reachable', detail: '  ' } }, '"analysis.detail"'],
    ['an unknown state', { analysis: { state: 'fine', justification: 'code_not_reachable', detail: 'Unused.' } }, '"analysis.state"'],
    ['no analysis', { analysis: undefined }, '"analysis.state"'],
    ['no expiry', { properties: [] }, '"thecore:expires"'],
    ['an expiry that is not a date', { properties: [{ name: 'thecore:expires', value: '2999-02-30' }] }, '"thecore:expires"'],
    ['an expiry with an impossible month', { properties: [{ name: 'thecore:expires', value: '2999-13-45' }] }, '"thecore:expires"'],
    ['no advisory id', { id: '' }, '"id"'],
    ['no affected package', { affects: [] }, '"affects"'],
    ['an affected ref that is not an npm purl', { affects: [{ ref: 'axios' }] }, '"affects"'],
  ])('fails on a statement with %s and names the statement and the field', (_label, overrides, field) => {
    const { status, output } = run({ components: [component('axios', '1.7.9')], statements: [statement('axios', overrides)] });

    expect(status).toBe(1);
    expect(output).toContain('vulnerabilities[0]');
    expect(output).toContain(field);
  });

  it('fails on a statement that is not an object', () => {
    const { status, output } = run({ components: [component('axios', '1.7.9')], statements: ['GHSA-axios'] });

    expect(status).toBe(1);
    expect(output).toContain('vulnerabilities[0]');
  });

  it.each([
    ['not JSON', 'not json'],
    ['not CycloneDX', JSON.stringify({ vulnerabilities: [] })],
    ['without a vulnerabilities list', JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.5' })],
  ])('fails with exit code 3 when the VEX file is %s', (_label, vex) => {
    const { status, output } = run({ components: [component('axios', '1.7.9')], vex });

    expect(status).toBe(3);
    expect(output).toContain('Invalid VEX');
  });

  it('fails with exit code 3 when an audit entry has no nodes or via list', () => {
    const { status, output } = run({
      components: [component('axios', '1.7.9')],
      vulnerabilities: { axios: { name: 'axios', severity: 'high' } },
    });

    expect(status).toBe(3);
    expect(output).toContain('Invalid audit report');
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

  describe('--dir (#482)', () => {
    // Una directory con manifest e lockfile, e un `npm` finto che risponde ad `audit` e `sbom` con i file
    // che trova nella directory da cui è lanciato: un comando lanciato altrove non troverebbe nulla.
    const runOnDir = ({ statements, lock = true, audit } = {}) => {
      const packages = [component('fresh-lib', '2.0.0')];
      const target = join(dir, 'fresh');
      const bin = join(dir, 'bin');
      mkdirSync(target);
      mkdirSync(bin);
      writeFileSync(join(bin, 'npm'), '#!/bin/sh\ncat "$1.json"\n');
      chmodSync(join(bin, 'npm'), 0o755);
      const manifest = { name: 'root-app', version: '0.0.1', dependencies: { 'fresh-lib': '^2.0.0' } };
      const document = JSON.parse(lockDocument(packages));
      document.packages[''] = manifest;
      writeFileSync(join(target, 'package.json'), JSON.stringify(manifest));
      if (lock) writeFileSync(join(target, 'package-lock.json'), JSON.stringify(document));
      writeFileSync(
        join(target, 'sbom.json'),
        JSON.stringify({ metadata: { component: { 'bom-ref': 'root-app@0.0.1' } }, components: packages }),
      );
      writeFileSync(
        join(target, 'audit.json'),
        audit ?? JSON.stringify({ vulnerabilities: { 'fresh-lib': vulnerability('fresh-lib', 'low') } }),
      );
      writeFileSync(join(dir, 'vex.cdx.json'), vexDocument(statements));
      const result = spawnSync(process.execPath, [SCRIPT, '--dir', target, '--vex', join(dir, 'vex.cdx.json')], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
      });
      return { status: result.status, output: result.stdout + result.stderr };
    };

    it('takes SBOM, audit data and lockfile from that directory', () => {
      const { status, output } = runOnDir();

      expect(status).toBe(1);
      expect(output).toContain('fresh-lib@2.0.0');
    });

    it('still applies the VEX statements', () => {
      const { status, output } = runOnDir({ statements: [statement('fresh-lib')] });

      expect(status).toBe(0);
      expect(output).toContain('covered by VEX GHSA-fresh-lib');
    });

    it('exits 3 when the directory has no lockfile', () => {
      expect(runOnDir({ lock: false }).status).toBe(3);
    });

    it('exits 3 when npm audit prints nothing for that directory', () => {
      expect(runOnDir({ audit: '' }).status).toBe(3);
    });
  });

  describe('declared dependency behind an advisory (#498)', () => {
    // Un lockfile in cui la root dichiara `peers` e ogni pacchetto le dipendenze date.
    const lockWith = (peers, packages) =>
      JSON.stringify({
        packages: {
          '': { peerDependencies: Object.fromEntries(peers.map((name) => [name, '*'])) },
          ...Object.fromEntries(packages.map(({ path, ...entry }) => [path, entry])),
        },
      });
    const router = component('react-router', '7.1.3');
    const routerDom = component('react-router-dom', '7.1.3');
    const react = component('react', '19.0.0');
    const reactDom = component('react-dom', '19.0.0');
    const scheduler = component('scheduler', '0.25.0');
    const components = [router, routerDom, react, reactDom, scheduler];
    const lock = lockWith(
      ['react', 'react-dom', 'react-router-dom'],
      [
        react,
        scheduler,
        { ...reactDom, dependencies: { scheduler: '*' }, peerDependencies: { react: '*' } },
        { ...router, peerDependencies: { react: '*', 'react-dom': '*' } },
        { ...routerDom, dependencies: { 'react-router': '*' }, peerDependencies: { react: '*', 'react-dom': '*' } },
      ],
    );

    it('names the declared dependency that brings in a vulnerable transitive one', () => {
      const { status, output } = run({
        components,
        lock,
        vulnerabilities: { 'react-router': vulnerability('react-router', 'high') },
      });

      expect(status).toBe(1);
      expect(output).toContain('react-router@7.1.3 (via react-router-dom) — high');
    });

    it('adds nothing to a dependency that package.json declares itself', () => {
      const { output } = run({ components, lock, vulnerabilities: { react: vulnerability('react', 'low') } });

      expect(output).toContain('react@19.0.0 — low');
    });

    it('stops at the nearest declared dependency, the one whose range has to rise', () => {
      // react-router-dom arriva a scheduler solo attraverso react-dom, che è dichiarata a sua volta.
      const { output } = run({ components, lock, vulnerabilities: { scheduler: vulnerability('scheduler', 'low') } });

      expect(output).toContain('scheduler@0.25.0 (via react-dom) — low');
    });

    it('names it on every installed copy, also the one that only a dev package uses', () => {
      const nested = 'node_modules/dev-d/node_modules/scheduler';
      const document = JSON.parse(lock);
      document.packages['node_modules/dev-d'] = { version: '1.0.0', dependencies: { scheduler: '*' } };
      document.packages[nested] = { version: '0.25.0' };
      const { output } = run({
        components,
        lock: JSON.stringify(document),
        vulnerabilities: { scheduler: { ...vulnerability('scheduler', 'low'), nodes: [scheduler.path, nested] } },
      });

      expect(output.match(/scheduler@0\.25\.0 \(via react-dom\)/g)).toHaveLength(2);
    });

    it('names every declared dependency that brings it in, also when VEX covers it', () => {
      const shared = component('shared-lib', '1.0.0');
      const { status, output } = run({
        components: [react, reactDom, shared],
        lock: lockWith(
          ['react', 'react-dom'],
          [
            { ...react, dependencies: { 'shared-lib': '*' } },
            { ...reactDom, dependencies: { 'shared-lib': '*' } },
            shared,
          ],
        ),
        vulnerabilities: { 'shared-lib': vulnerability('shared-lib', 'low') },
        statements: [statement('shared-lib')],
      });

      expect(status).toBe(0);
      expect(output).toContain('shared-lib@1.0.0 (via react, react-dom) — low');
    });
  });

  describe('JSON report (#479)', () => {
    it('lists every runtime advisory, covered by VEX or not, and the statements applied', () => {
      const { status, report } = runWithReport({
        components: [component('axios', '1.7.9'), component('sileo', '0.1.4')],
        devPackages: [devPackage('vite', '6.0.0')],
        vulnerabilities: {
          axios: vulnerability('axios', 'high', { title: 'Axios SSRF' }),
          sileo: vulnerability('sileo', 'low'),
          vite: vulnerability('vite', 'critical'),
        },
        statements: [statement('sileo'), statement('react')],
      });

      expect(status).toBe(1);
      expect(report).toEqual({
        result: 'failed',
        runtimeDependencies: 2,
        advisories: [
          {
            id: 'GHSA-axios',
            package: 'axios',
            version: '1.7.9',
            severity: 'high',
            title: 'Axios SSRF',
            url: 'https://github.com/advisories/GHSA-axios',
            coveredByVex: false,
          },
          {
            id: 'GHSA-sileo',
            package: 'sileo',
            version: '0.1.4',
            severity: 'low',
            title: 'sileo is broken',
            url: 'https://github.com/advisories/GHSA-sileo',
            coveredByVex: true,
          },
        ],
        vexStatementsApplied: [
          {
            id: 'GHSA-sileo',
            affects: ['pkg:npm/sileo'],
            state: 'not_affected',
            justification: 'code_not_reachable',
            detail: 'thecore-auth never calls the vulnerable code of sileo.',
            expires: '2999-12-31',
          },
        ],
        invalidVexStatements: [],
      });
    });

    it('is written when the audit passes', () => {
      const { status, report } = runWithReport({ components: [component('axios', '1.7.9')] });

      expect(status).toBe(0);
      expect(report).toEqual({
        result: 'passed',
        runtimeDependencies: 1,
        advisories: [],
        vexStatementsApplied: [],
        invalidVexStatements: [],
      });
    });

    it('says why the audit failed when only a VEX statement is wrong', () => {
      const { status, report } = runWithReport({
        components: [component('axios', '1.7.9')],
        statements: [statement('axios', { properties: [{ name: 'thecore:expires', value: '2000-01-01' }] })],
      });

      expect(status).toBe(1);
      expect(report.result).toBe('failed');
      expect(report.advisories).toEqual([]);
      expect(report.invalidVexStatements).toEqual([
        'vulnerabilities[0] (GHSA-axios): expired on 2000-01-01: review it again',
      ]);
    });

    it('lists once an advisory that reaches two installed copies of the same version', () => {
      const nested = 'node_modules/axios/node_modules/qs';
      const { report } = runWithReport({
        components: [component('axios', '1.7.9'), component('qs', '6.13.0')],
        devPackages: [devPackage('qs', '6.13.0', nested)],
        vulnerabilities: { qs: { ...vulnerability('qs', 'high'), nodes: ['node_modules/qs', nested] } },
        statements: [statement('qs')],
      });

      expect(report.advisories).toHaveLength(1);
      expect(report.vexStatementsApplied).toHaveLength(1);
    });

    it('leaves text output and exit code as without the option, and holds no path', () => {
      const options = {
        components: [component('axios', '1.7.9')],
        vulnerabilities: { axios: vulnerability('axios', 'high') },
      };
      const plain = run(options);
      const { status, output, text } = runWithReport(options);

      expect({ status, output }).toEqual(plain);
      expect(text).not.toContain(dir);
      expect(text).not.toContain('node_modules');
    });

    it.each([
      ['audit report', { audit: 'not json' }],
      ['VEX file', { vex: 'not json' }],
      ['lockfile', { lock: 'not json' }],
      ['SBOM', { components: undefined }],
    ])('is not written when the %s cannot be read', (_label, broken) => {
      const { status, text } = runWithReport({ components: [component('axios', '1.7.9')], ...broken });

      expect(status).toBe(3);
      expect(text).toBeUndefined();
    });

    it('exits 4, not as a finding, when the report cannot be written', () => {
      const { status, output } = run({
        components: [component('axios', '1.7.9')],
        report: join(dir, 'missing', 'report.json'),
      });

      expect(status).toBe(4);
      expect(output).toContain('Cannot write the report');
    });
  });
});
