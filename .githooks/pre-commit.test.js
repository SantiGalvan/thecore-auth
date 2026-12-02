// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('./pre-commit', import.meta.url));

// Fake credentials are assembled at runtime so this file never contains a literal that the hook
// itself (or any other scanner) would flag.
const GITHUB_TOKEN = 'ghp' + '_' + 'R7kQ2mZx9VbLp4TnW8sYc3HdJf6GaE1uK0iO';
const FAKE_PASSWORD = 'Tr0ub4dor' + '&3horse';

let repo;

const git = (...args) => execFileSync('git', args, { cwd: repo, stdio: 'pipe' });

const stage = (file, content) => {
  writeFileSync(join(repo, file), content);
  git('add', file);
};

const runHook = () => {
  const result = spawnSync('bash', [HOOK], { cwd: repo, encoding: 'utf8' });
  return { status: result.status, output: result.stdout + result.stderr };
};

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'secret-hook-'));
  git('init', '-q');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  git('config', 'commit.gpgsign', 'false');
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('pre-commit secret hook', () => {
  it('blocks a staged GitHub token and reports file:line without the full value', () => {
    stage('config.js', `const a = 1;\nconst gh = '${GITHUB_TOKEN}';\n`);

    const { status, output } = runHook();

    expect(status).not.toBe(0);
    expect(output).toContain('config.js:2');
    expect(output).toContain('GitHub token');
    expect(output).not.toContain(GITHUB_TOKEN);
  });

  it('blocks a staged PEM private key', () => {
    const pem = ['-----BEGIN RSA ' + 'PRIVATE KEY-----', 'MIIEpAIBAAKCAQEA1x', '-----END RSA PRIVATE KEY-----'];
    stage('id_rsa', pem.join('\n') + '\n');

    const { status, output } = runHook();

    expect(status).not.toBe(0);
    expect(output).toContain('id_rsa:1');
    expect(output).toContain('private key');
  });

  it.each([
    ['GitHub OAuth token', 'GitHub token', 'gho' + '_' + 'a8Kd02LmQx7ZpR4tW9nB3cV6yH1jF5gE2sUo'],
    ['GitHub fine-grained token', 'GitHub token', 'github' + '_pat_' + '11ABCDEFG0aBcDeFgHiJkL_mNoPqRsTuVwXyZ0123456789'],
    ['OpenAI-style key', 'sk- API key', 'sk' + '-' + 'proj4f9Kq2LmZx8VbNc3TrWy7HdJs6Ga'],
    ['AWS access key id', 'AWS access key', 'AKIA' + 'IOSFODNN7Q2XK4ZB'],
  ])('blocks a staged %s', (_label, patternName, value) => {
    stage('notes.txt', `${value}\n`);

    const { status, output } = runHook();

    expect(status).not.toBe(0);
    expect(output).toContain(`notes.txt:1 matches ${patternName}`);
    expect(output).not.toContain(value);
  });

  it('blocks a real-looking quoted password assignment without echoing the value', () => {
    stage('config.json', `{\n  "user": "admin",\n  "password": "${FAKE_PASSWORD}"\n}\n`); // secret-check: allow

    const { status, output } = runHook();

    expect(status).not.toBe(0);
    expect(output).toContain('config.json:3');
    expect(output).toContain('password assignment');
    expect(output).not.toContain(FAKE_PASSWORD);
  });

  it('accepts obvious placeholders', () => {
    stage(
      'config.json',
      [
        '{',
        '  "password": "xxxxxxxx",',
        '  "backendToken": "<your-backend-token>",',
        '  "api_key": "your-api-key-here",',
        '  "secret": "YOUR_SECRET_VALUE"',
        '}',
      ].join('\n') + '\n',
    );

    const { status, output } = runHook();

    expect(output).toBe('');
    expect(status).toBe(0);
  });

  it('accepts a line carrying the secret-check: allow marker', () => {
    stage('fixture.js', `const sample = '${GITHUB_TOKEN}'; // secret-check: allow\n`);

    const { status, output } = runHook();

    expect(output).toBe('');
    expect(status).toBe(0);
  });

  it('accepts a commit whose secrets appear only in removed lines', () => {
    stage('config.js', `const gh = '${GITHUB_TOKEN}';\nconst password = "${FAKE_PASSWORD}";\nconst a = 1;\n`); // secret-check: allow
    git('commit', '-q', '--no-verify', '-m', 'seed');
    stage('config.js', 'const a = 2;\n');

    const { status, output } = runHook();

    expect(output).toBe('');
    expect(status).toBe(0);
  });

  it('matches token formats case-sensitively, so ordinary words are accepted', () => {
    stage('README.md', 'Regions: AsiaPacificHeadquarters2026 and Skiing-season-holiday-calendar\n');

    const { status, output } = runHook();

    expect(output).toBe('');
    expect(status).toBe(0);
  });
});
