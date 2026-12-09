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

const resolveWith = (condition, specifier) => {
  const script = condition === 'import'
    ? `console.log(import.meta.resolve(${JSON.stringify(specifier)}))`
    : `console.log(require.resolve(${JSON.stringify(specifier)}))`;
  const args = condition === 'import' ? ['--input-type=module', '-e', script] : ['-e', script];
  const out = execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8' }).trim();
  return out.startsWith('file://') ? realpathSync(new URL(out)) : realpathSync(out);
};

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'thecore-auth-exports-'));
  pkgDir = join(root, 'node_modules', 'thecore-auth');
  mkdirSync(join(pkgDir, 'dist'), { recursive: true });
  writeFileSync(join(pkgDir, 'package.json'), pkgJson);
  distFiles.forEach((file) => writeFileSync(join(pkgDir, 'dist', file), ''));
  pkgDir = realpathSync(pkgDir);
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
