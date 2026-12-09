// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Resolves specifiers through Node's own resolver against the real package.json,
// installed in a throwaway node_modules with empty dist files (dist/ is not committed).
const pkgJson = readFileSync(new URL('../package.json', import.meta.url), 'utf8');
const distFiles = ['thecore-auth.esm.js', 'thecore-auth.cjs.js', 'thecore-auth.css'];

let root;
let pkgDir;

// How Node resolves a specifier under each export condition.
const resolvers = {
  import: (specifier) => ['--input-type=module', '-e', `console.log(import.meta.resolve(${JSON.stringify(specifier)}))`],
  require: (specifier) => ['-e', `console.log(require.resolve(${JSON.stringify(specifier)}))`],
};

const resolveWith = (condition, specifier) => {
  const args = resolvers[condition](specifier);
  const out = execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8' }).trim();
  return out.startsWith('file://') ? realpathSync(new URL(out)) : realpathSync(out);
};

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'thecore-auth-exports-'));
  const installDir = join(root, 'node_modules', 'thecore-auth');
  mkdirSync(join(installDir, 'dist'), { recursive: true });
  writeFileSync(join(installDir, 'package.json'), pkgJson);
  distFiles.forEach((file) => writeFileSync(join(installDir, 'dist', file), ''));
  pkgDir = realpathSync(installDir);
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('package.json exports', () => {
  it.each(['import', 'require'])(
    'resolves the documented CSS import thecore-auth/dist/thecore-auth.css (%s)',
    (condition) => {
      expect(resolveWith(condition, 'thecore-auth/dist/thecore-auth.css'))
        .toBe(join(pkgDir, 'dist', 'thecore-auth.css'));
    },
  );

  it('resolves the package root to the ESM build for import', () => {
    expect(resolveWith('import', 'thecore-auth')).toBe(join(pkgDir, 'dist', 'thecore-auth.esm.js'));
  });

  it('resolves the package root to the CJS build for require', () => {
    expect(resolveWith('require', 'thecore-auth')).toBe(join(pkgDir, 'dist', 'thecore-auth.cjs.js'));
  });
});
