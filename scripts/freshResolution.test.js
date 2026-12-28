// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./freshResolution.js', import.meta.url));

const MANIFEST = {
  name: 'app',
  version: '1.2.3',
  scripts: { postinstall: 'echo never' },
  dependencies: { 'prod-a': '^1.0.0' },
  peerDependencies: { 'peer-p': '^19.0.0' },
  devDependencies: { 'dev-d': '^1.0.0', 'peer-p': '^19.1.0' },
  overrides: { 'prod-a': '1.0.0' },
};
const CHECKOUT_LOCK = '{"lockfileVersion":3,"packages":{"node_modules/prod-a":{"version":"1.0.0"}}}';

let root;
let checkout;
let out;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'fresh-resolution-'));
  checkout = join(root, 'checkout');
  out = join(root, 'fresh');
  mkdirSync(checkout);
  writeFileSync(join(checkout, 'package.json'), JSON.stringify(MANIFEST));
  writeFileSync(join(checkout, 'package-lock.json'), CHECKOUT_LOCK);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

// Lancia lo script dal checkout del fixture con un `npm` finto nel PATH, così il test non raggiunge il
// registry: il finto annota directory, argomenti e file che trova, poi esegue `body`.
const run = ({ args = ['--out', out], body = 'echo "{}" > package-lock.json' } = {}) => {
  const bin = join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(
    join(bin, 'npm'),
    `#!/bin/sh\npwd > "${bin}/cwd"\necho "$*" > "${bin}/args"\nls -A > "${bin}/files"\n${body}\n`,
  );
  chmodSync(join(bin, 'npm'), 0o755);
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: checkout,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  });
  const noted = (name) => (existsSync(join(bin, name)) ? readFileSync(join(bin, name), 'utf8').trim() : undefined);
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, noted };
};

describe('fresh resolution CLI', () => {
  it('resolves the ranges of dependencies and peerDependencies alone, with no lockfile to start from', () => {
    const { status, stdout, noted } = run();

    expect(status).toBe(0);
    expect(stdout).toContain(out);
    expect(noted('cwd')).toBe(out);
    // Il solo package.json: con un lockfile npm terrebbe le versioni già scritte.
    expect(noted('files')).toBe('package.json');
    // Nome e versione servono a sbom:verify. Niente devDependencies, scripts né overrides, che un'app
    // host non vede.
    expect(JSON.parse(readFileSync(join(out, 'package.json'), 'utf8'))).toEqual({
      name: 'app',
      version: '1.2.3',
      dependencies: MANIFEST.dependencies,
      peerDependencies: MANIFEST.peerDependencies,
    });
  });

  it('writes only the lockfile, runs no install script and does not trust cached package data', () => {
    const args = run().noted('args').split(' ');

    expect(args[0]).toBe('install');
    expect(args).toEqual(expect.arrayContaining(['--package-lock-only', '--ignore-scripts', '--prefer-online']));
  });

  it('leaves the checkout as it was', () => {
    run();

    expect(readdirSync(checkout).sort()).toEqual(['package-lock.json', 'package.json']);
    expect(readFileSync(join(checkout, 'package.json'), 'utf8')).toBe(JSON.stringify(MANIFEST));
    expect(readFileSync(join(checkout, 'package-lock.json'), 'utf8')).toBe(CHECKOUT_LOCK);
  });

  it('fails with the npm error when the ranges cannot be resolved', () => {
    const { status, stdout, stderr } = run({ body: 'echo "npm error ERESOLVE" >&2; exit 1' });

    expect(status).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('npm error ERESOLVE');
  });

  it('keeps the npm error when it runs under npm run --silent, as the nightly check does', () => {
    // `npm run --silent` passa loglevel=silent ai processi figli: npm fallirebbe senza dire perché.
    expect(run().noted('args').split(' ')).toContain('--loglevel=error');
  });

  it('fails when npm ends without writing a lockfile', () => {
    const { status, stderr } = run({ body: 'exit 0' });

    expect(status).toBe(1);
    expect(stderr).toContain('package-lock.json');
  });

  it('refuses a directory that already exists, which may hold an old lockfile', () => {
    mkdirSync(out);

    const { status, stderr, noted } = run();

    expect(status).toBe(1);
    expect(stderr).toContain(out);
    expect(noted('args')).toBeUndefined();
  });

  it('refuses a directory inside the checkout', () => {
    const { status, stderr, noted } = run({ args: ['--out', 'fresh'] });

    expect(status).toBe(1);
    expect(stderr).toContain('outside');
    expect(noted('args')).toBeUndefined();
    expect(existsSync(join(checkout, 'fresh'))).toBe(false);
  });

  it('fails when --out is missing', () => {
    const { status, stderr } = run({ args: [] });

    expect(status).toBe(1);
    expect(stderr).toContain('--out');
  });

  describe('--floors (#498)', () => {
    const floors = (peerDependencies) => {
      writeFileSync(join(checkout, 'package.json'), JSON.stringify({ ...MANIFEST, peerDependencies }));
      return run({ args: ['--floors', '--out', out] });
    };

    it('resolves the shared dependencies alone, each at the lowest version its range allows', () => {
      const { status, stdout } = floors({ 'peer-p': '^19.0.0', 'peer-q': '^7.18.5' });

      expect(status).toBe(0);
      // Versioni esatte: con un range npm sceglierebbe la più recente. Senza dipendenze interne, il cui
      // minimo non ha una regola (ADR 0004).
      expect(JSON.parse(readFileSync(join(out, 'package.json'), 'utf8'))).toEqual({
        name: 'app',
        version: '1.2.3',
        peerDependencies: { 'peer-p': '19.0.0', 'peer-q': '7.18.5' },
      });
      expect(stdout).toContain('peer-p@19.0.0, peer-q@7.18.5');
    });

    it('fails, naming the dependency, when its range has no lowest version', () => {
      const { status, stderr, noted } = floors({ 'peer-p': 'latest' });

      expect(status).toBe(1);
      expect(stderr).toContain('Floor resolution failed');
      expect(stderr).toContain('peer-p');
      expect(noted('args')).toBeUndefined();
    });

    it('fails when there is no shared dependency to judge', () => {
      expect(floors(undefined).status).toBe(1);
    });
  });
});
