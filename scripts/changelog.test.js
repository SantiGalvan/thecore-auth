// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./changelog.js', import.meta.url));

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

const INTRO = '# Changelog\n\nMaster index of every change.\n';

let repo;

const git = (...args) => execFileSync('git', args, { cwd: repo, stdio: 'pipe' });
const read = (path) => readFileSync(join(repo, path), 'utf8');

const runScript = (...args) => {
  const result = spawnSync('node', [SCRIPT, ...args], { cwd: repo, encoding: 'utf8' });
  return { status: result.status, output: result.stdout + result.stderr };
};

const setup = ({ version = '1.2.3', changelog = `${INTRO}\n## 1.2.3\n\n- [old](docs/en/changelog/old.md) — older change\n` } = {}) => {
  writeFileSync(
    join(repo, 'package.json'),
    JSON.stringify({
      name: 'demo',
      version,
      repository: { type: 'git', url: 'https://github.com/acme/demo' },
    }),
  );
  writeFileSync(join(repo, 'CHANGELOG.md'), changelog);
  mkdirSync(join(repo, 'docs/en/changelog'), { recursive: true });
  mkdirSync(join(repo, 'docs/it/changelog'), { recursive: true });
  git('add', '.');
  git('commit', '-q', '-m', 'init');
  git('checkout', '-q', '-b', 'chore/add-widget');
};

const EN = `docs/en/changelog/${TODAY}-1.2.3-chore-add-widget.md`;
const IT = `docs/it/changelog/${TODAY}-1.2.3-chore-add-widget.md`;

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'changelog-script-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  git('config', 'commit.gpgsign', 'false');
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('changelog scaffold script', () => {
  it('creates the English entry named after date, version and branch, with Branch & Version filled', () => {
    setup();

    const { status } = runScript('Add a widget');

    expect(status).toBe(0);
    const en = read(EN);
    expect(en.startsWith('# Add a widget\n')).toBe(true);
    expect(en).toContain('## Branch & Version\n- **Branch:** `chore/add-widget`\n- **Version:** `1.2.3`\n');
  });

  it('creates the Italian entry with the same name, a TODO title and Branch & Version filled', () => {
    setup();

    runScript('Add a widget');

    const italian = read(IT);
    expect(italian.startsWith('# TODO\n')).toBe(true);
    expect(italian).toContain('## Branch & Version\n- **Branch:** `chore/add-widget`\n- **Version:** `1.2.3`\n');
  });

  it('appends the index line at the end of the current version section', () => {
    setup({
      changelog:
        `${INTRO}\n## 1.2.3\n\n- [old](docs/en/changelog/old.md) — older change\n\n` +
        '## 1.2.2\n\n- [older](docs/en/changelog/older.md) — oldest change\n',
    });

    runScript('Add a widget');

    expect(read('CHANGELOG.md')).toBe(
      `${INTRO}\n## 1.2.3\n\n- [old](docs/en/changelog/old.md) — older change\n` +
        `- [chore-add-widget](${EN}) — add a widget\n\n` +
        '## 1.2.2\n\n- [older](docs/en/changelog/older.md) — oldest change\n',
    );
  });

  it('creates the version heading above the newest one when it is missing', () => {
    setup({
      version: '1.3.0',
      changelog: `${INTRO}\n## 1.2.3\n\n- [old](docs/en/changelog/old.md) — older change\n`,
    });

    const { status } = runScript('Add a widget');

    expect(status).toBe(0);
    expect(read('CHANGELOG.md')).toBe(
      `${INTRO}\n## 1.3.0\n\n` +
        `- [chore-add-widget](docs/en/changelog/${TODAY}-1.3.0-chore-add-widget.md) — add a widget\n\n` +
        '## 1.2.3\n\n- [old](docs/en/changelog/old.md) — older change\n',
    );
  });

  it('fills Tracking in both entries from --issue and --odoo', () => {
    setup();

    const { status } = runScript('Add a widget', '--issue', '55', '--odoo', '6420', '--odoo', '6423');

    expect(status).toBe(0);
    const tracking =
      '## Tracking\n' +
      '- GitHub Issue: [#55](https://github.com/acme/demo/issues/55)\n' +
      '- Odoo: [#6420](https://odoo.labs.bancolini.com/odoo/project.task/6420), ' +
      '[#6423](https://odoo.labs.bancolini.com/odoo/project.task/6423)\n\n## Branch & Version';
    expect(read(EN)).toContain(tracking);
    expect(read(IT)).toContain(tracking);
  });

  it('leaves the Tracking placeholder when no --issue or --odoo is given', () => {
    setup();

    runScript('Add a widget');

    const placeholder = '## Tracking\nLink to the GitHub Issue(s) and the main Odoo task/subtasks.\n';
    expect(read(EN)).toContain(placeholder);
    expect(read(IT)).toContain(placeholder);
  });

  it('adds the first version heading to an index that has none yet', () => {
    setup({ changelog: INTRO });

    runScript('Add a widget');

    expect(read('CHANGELOG.md')).toBe(`${INTRO}\n## 1.2.3\n\n- [chore-add-widget](${EN}) — add a widget\n`);
  });

  it('refuses without a title and prints the usage', () => {
    setup();

    const { status, output } = runScript('--issue', '55');

    expect(status).not.toBe(0);
    expect(output).toContain('Usage: npm run changelog --');
    expect(existsSync(join(repo, EN))).toBe(false);
  });

  it('refuses without writing anything when one of the entries already exists', () => {
    setup();
    writeFileSync(join(repo, IT), 'already written\n');
    const changelogBefore = read('CHANGELOG.md');

    const { status, output } = runScript('Add a widget');

    expect(status).not.toBe(0);
    expect(output).toContain(IT);
    expect(existsSync(join(repo, EN))).toBe(false);
    expect(read(IT)).toBe('already written\n');
    expect(read('CHANGELOG.md')).toBe(changelogBefore);
  });
});
