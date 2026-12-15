// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./confirmMajorBump.js', import.meta.url));

let dir;

// La CLI legge la versione dal package.json della cartella da cui npm la lancia: qui una cartella
// temporanea, così il test non dipende dalla versione reale del pacchetto.
const confirm = (input, version = '1.4.2') => {
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'demo', version }));
  const result = spawnSync('node', [SCRIPT], { cwd: dir, input, encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout };
};

describe('confirmMajorBump', () => {
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'confirm-major-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('shows the current and the next major version', () => {
    const { stdout } = confirm('y\n');

    expect(stdout).toContain('1.4.2');
    expect(stdout).toContain('2.0.0');
  });

  it('computes the next major of a 0.x version', () => {
    expect(confirm('n\n', '0.0.231').stdout).toContain('1.0.0');
  });

  // npm version major su una prerelease rilascia la stessa major: il prompt deve mostrare quella.
  it('shows the version npm produces for a prerelease', () => {
    expect(confirm('n\n', '2.0.0-beta.1').stdout).toContain('→ 2.0.0.');
  });

  it('lets the bump run on y', () => {
    expect(confirm('y\n').status).toBe(0);
  });

  it.each([
    ['n', 'n\n'],
    ['empty input', '\n'],
    ['closed stdin', ''],
    ['anything else', 'yes\n'],
    ['an uppercase Y', 'Y\n'],
    ['a padded y', ' y \n'],
  ])('stops the bump on %s', (_, input) => {
    expect(confirm(input).status).toBe(1);
  });
});
