// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { buildRuntimeSbom, componentKey } from './runtimeSbom.js';
import { SCRIPT_TIMEOUTS } from './scriptTestTimeouts.js';

// Genera l'SBOM runtime con `npm sbom`: sotto il carico della coverage supera i 5 s di default (#365).
vi.setConfig(SCRIPT_TIMEOUTS);

const SCRIPT = fileURLToPath(new URL('./runtimeSbom.js', import.meta.url));

let dir;

const pkg = (version, extra = {}) => ({ version, license: 'MIT', ...extra });

// Albero fixture: `app` ha una dependency (prod-a), una peer (peer-p) e due devDependencies
// (dev-d e prod-a, duplicata come nel package.json reale). prod-a e dev-d condividono `shared`;
// `nested` esiste in due versioni, una solo dev in radice e una runtime annidata sotto prod-a.
const MANIFEST = {
  name: 'app',
  version: '1.0.0',
  dependencies: { 'prod-a': '^1.0.0' },
  peerDependencies: { 'peer-p': '^1.0.0' },
  devDependencies: { 'dev-d': '^1.0.0', 'prod-a': '^1.0.0', 'peer-p': '^1.0.0' },
};

const LOCK = {
  name: 'app',
  version: '1.0.0',
  lockfileVersion: 3,
  requires: true,
  packages: {
    '': MANIFEST,
    'node_modules/prod-a': pkg('1.0.0', {
      dev: true,
      dependencies: { shared: '^1.0.0', nested: '^2.0.0' },
      optionalDependencies: { 'opt-o': '^1.0.0', 'opt-missing': '^1.0.0' },
      peerDependencies: { 'peer-p': '^1.0.0', 'peer-unmet': '^1.0.0' },
      peerDependenciesMeta: { 'peer-unmet': { optional: true } },
    }),
    'node_modules/prod-a/node_modules/nested': pkg('2.0.0', { dev: true, license: 'ISC' }),
    'node_modules/opt-o': pkg('1.0.0', { dev: true, optional: true }),
    'node_modules/shared': pkg('1.0.0', { license: '0BSD' }),
    'node_modules/peer-p': pkg('1.0.0', { dev: true, dependencies: { 'peer-child': '^1.0.0' } }),
    'node_modules/peer-child': pkg('1.0.0', { dev: true }),
    'node_modules/dev-d': pkg('1.0.0', { dev: true, dependencies: { shared: '^1.0.0', nested: '^1.0.0' } }),
    'node_modules/nested': pkg('1.0.0', { dev: true }),
  },
};

const run = (...args) => runWith({}, ...args);

const runWith = (env, ...args) => {
  writeFileSync(join(dir, 'package.json'), JSON.stringify(MANIFEST));
  writeFileSync(join(dir, 'package-lock.json'), JSON.stringify(LOCK));
  const result = spawnSync('node', [SCRIPT, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, ...env } });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

// Un `npm` finto, primo nel PATH, che stampa come SBOM quello del vero npm senza i componenti
// `dropped`: simula una versione di npm che perde pacchetti runtime (#405).
const npmDropping = (...dropped) => {
  run();
  const full = spawnSync('npm', ['sbom', '--package-lock-only', '--sbom-format', 'cyclonedx'], { cwd: dir, encoding: 'utf8' });
  const sbom = JSON.parse(full.stdout);
  sbom.components = sbom.components.filter((c) => !dropped.includes(componentKey(c)));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'sbom.json'), JSON.stringify(sbom));
  writeFileSync(join(bin, 'npm'), `#!/bin/sh\ncat "${join(bin, 'sbom.json')}"\n`);
  chmodSync(join(bin, 'npm'), 0o755);
  return { PATH: `${bin}:${process.env.PATH}` };
};

const refs = (sbom) => sbom.components.map(componentKey).sort();

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'runtime-sbom-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('runtime SBOM CLI', () => {
  it('lists dependencies, peers and their transitive packages, leaving out the dev-only ones', () => {
    const { status, stdout } = run();

    expect(status).toBe(0);
    const sbom = JSON.parse(stdout);
    expect(sbom.bomFormat).toBe('CycloneDX');
    expect(refs(sbom)).toEqual([
      'nested@2.0.0',
      'opt-o@1.0.0',
      'peer-child@1.0.0',
      'peer-p@1.0.0',
      'prod-a@1.0.0',
      'shared@1.0.0',
    ]);
  });

  it('keeps the licences npm reports for each component', () => {
    const sbom = JSON.parse(run().stdout);

    const licence = (name) => sbom.components.find((c) => c.name === name).licenses;
    expect(licence('shared')).toEqual([{ license: { id: '0BSD' } }]);
    expect(licence('nested')).toEqual([{ license: { id: 'ISC' } }]);
  });

  it('keeps only runtime packages in the dependency graph', () => {
    const sbom = JSON.parse(run().stdout);

    const graphRefs = sbom.dependencies.flatMap((d) => [d.ref, ...(d.dependsOn ?? [])]);
    expect(graphRefs).not.toContain('dev-d@1.0.0');
    expect(graphRefs).not.toContain('nested@1.0.0');
    expect(graphRefs).toContain('shared@1.0.0');
  });

  it('names the package of package.json in metadata.component, whatever the folder is called', () => {
    // npm sbom --package-lock-only usa il nome della cartella: qui `runtime-sbom-XXXXXX`.
    const sbom = JSON.parse(run().stdout);

    expect(sbom.metadata.component).toMatchObject({ name: 'app', version: '1.0.0' });
  });

  it('writes the SBOM to the path given with --out', () => {
    const out = join(dir, 'runtime-sbom.json');

    const { status, stdout } = run('--out', out);

    expect(status).toBe(0);
    expect(stdout).toContain(out);
    expect(refs(JSON.parse(readFileSync(out, 'utf8')))).toContain('prod-a@1.0.0');
  });

  it('reads the package in the directory given with --dir instead of the current one', () => {
    run();

    const result = spawnSync('node', [SCRIPT, '--dir', dir], { cwd: tmpdir(), encoding: 'utf8' });

    expect(result.status).toBe(0);
    const sbom = JSON.parse(result.stdout);
    expect(sbom.metadata.component.name).toBe('app');
    expect(refs(sbom)).toContain('prod-a@1.0.0');
  });

  it('keeps a runtime dependency installed under an alias, as npm names it in its SBOM', () => {
    const manifest = { ...MANIFEST, dependencies: { ...MANIFEST.dependencies, 'alias-x': 'npm:real-x@^1.0.0' } };
    const lock = {
      ...LOCK,
      packages: {
        ...LOCK.packages,
        '': manifest,
        'node_modules/alias-x': pkg('1.0.0', { name: 'real-x' }),
      },
    };
    writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest));
    writeFileSync(join(dir, 'package-lock.json'), JSON.stringify(lock));

    const result = spawnSync('node', [SCRIPT], { cwd: dir, encoding: 'utf8' });

    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(refs(JSON.parse(result.stdout))).toContain('alias-x@1.0.0');
  });

  it('fails, naming the missing packages, when npm leaves a runtime package out of its SBOM (#405)', () => {
    const { status, stdout, stderr } = runWith(npmDropping('shared@1.0.0', 'opt-o@1.0.0'));

    expect(status).not.toBe(0);
    expect(stdout).toBe('');
    expect(stderr).toContain('shared@1.0.0');
    expect(stderr).toContain('opt-o@1.0.0');
    expect(stderr).not.toContain('prod-a@1.0.0');
  });

  it('fails with the npm error when there is no lockfile', () => {
    writeFileSync(join(dir, 'package.json'), JSON.stringify(MANIFEST));

    // Come sotto `npm run --silent`, che passa loglevel=silent ai processi figli.
    const env = { ...process.env, npm_config_loglevel: 'silent' };
    const result = spawnSync('node', [SCRIPT], { cwd: dir, encoding: 'utf8', env });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('npm sbom');
    expect(result.stderr).toContain('npm error');
  });
});

describe('buildRuntimeSbom', () => {
  it('keeps the npm failure as the cause of its error, for debugging (#402)', () => {
    // Senza package-lock.json `npm sbom --package-lock-only` fallisce.
    writeFileSync(join(dir, 'package.json'), JSON.stringify(MANIFEST));

    let thrown;
    try {
      buildRuntimeSbom(dir);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect(thrown.message).toContain('npm sbom failed');
    expect(thrown.cause).toBeInstanceOf(Error);
    expect(thrown.cause.status).not.toBe(0);
  });
});

it('refuses a lockfile without its root entry, instead of an SBOM with no components (#498)', () => {
  // Senza la voce "" non si sa che cosa dichiara il pacchetto: audit e licence check passerebbero sul nulla.
  const packages = Object.fromEntries(Object.entries(LOCK.packages).filter(([path]) => path !== ''));
  writeFileSync(join(dir, 'package.json'), JSON.stringify(MANIFEST));
  writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({ ...LOCK, packages }));

  expect(() => buildRuntimeSbom(dir)).toThrow('package-lock.json has no root entry');
});
