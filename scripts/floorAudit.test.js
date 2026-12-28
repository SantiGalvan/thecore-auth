// @vitest-environment node
import { afterEach, beforeEach, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

// I due step notturni dei floor in fila, risoluzione e audit (#498), con un `npm` finto al posto del
// registry: `router-dom` porta `router` alla stessa versione, e `router` ha un advisory solo alla 7.1.3.
const FAKE_NPM = `#!/usr/bin/env node
const { readFileSync, writeFileSync } = require('node:fs');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const { name, version, peerDependencies } = json('package.json');
const floor = peerDependencies['router-dom'];
const print = (value) => console.log(JSON.stringify(value));
switch (process.argv[2]) {
  case 'install':
    writeFileSync('package-lock.json', JSON.stringify({ packages: {
      '': { name, version, peerDependencies },
      'node_modules/router-dom': { version: floor, dependencies: { router: floor } },
      'node_modules/router': { version: floor },
    } }));
    break;
  case 'sbom':
    print({ metadata: { component: { 'bom-ref': 'app' } }, components: [
      { 'bom-ref': 'router-dom', name: 'router-dom', version: floor },
      { 'bom-ref': 'router', name: 'router', version: floor },
    ] });
    break;
  case 'audit':
    print({ vulnerabilities: floor === '7.1.3' ? { router: {
      nodes: ['node_modules/router'],
      via: [{ title: 'Open redirect', url: 'https://github.com/advisories/GHSA-router', severity: 'high' }],
    } } : {} });
}
`;

const script = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url));

let root;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'floor-audit-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const auditFloorOf = (range) => {
  const checkout = join(root, 'checkout');
  const bin = join(root, 'bin');
  const floors = join(root, 'floors');
  const vex = join(root, 'vex.cdx.json');
  mkdirSync(checkout);
  mkdirSync(bin);
  writeFileSync(join(bin, 'npm'), FAKE_NPM);
  chmodSync(join(bin, 'npm'), 0o755);
  writeFileSync(join(checkout, 'package.json'), JSON.stringify({ name: 'app', version: '1.0.0', peerDependencies: { 'router-dom': range } }));
  writeFileSync(vex, JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.5', vulnerabilities: [] }));
  const node = (...args) =>
    spawnSync(process.execPath, args, {
      cwd: checkout,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    });
  expect(node(script('freshResolution.js'), '--floors', '--out', floors).status).toBe(0);
  const { status, stdout, stderr } = node(script('runtimeAudit.js'), '--dir', floors, '--vex', vex);
  return { status, output: stdout + stderr };
};

it('fails on a floor with an advisory and names the shared dependency whose range has to rise', () => {
  const { status, output } = auditFloorOf('^7.1.3');

  expect(status).toBe(1);
  expect(output).toContain('router@7.1.3 (via router-dom) — high');
});

it('passes on a floor with no advisory', () => {
  expect(auditFloorOf('^7.18.5').status).toBe(0);
});
