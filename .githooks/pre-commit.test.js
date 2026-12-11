// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('./pre-commit', import.meta.url));

// Le credenziali finte vengono composte a runtime, così questo file non contiene mai un literal che l'hook
// stesso (o qualsiasi altro scanner) segnalerebbe.
const GITHUB_TOKEN = 'ghp' + '_' + 'R7kQ2mZx9VbLp4TnW8sYc3HdJf6GaE1uK0iO';
const FAKE_PASSWORD = 'Tr0ub4dor' + '&3horse'; // secret-check: allow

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

// Un commit accettato esce con 0 e non stampa nulla.
const expectAccepted = ({ status, output }) => {
  expect(output).toBe('');
  expect(status).toBe(0);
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

    expectAccepted(runHook());
  });

  it('accepts a line carrying the secret-check: allow marker', () => {
    stage('fixture.js', `const sample = '${GITHUB_TOKEN}'; // secret-check: allow\n`);

    expectAccepted(runHook());
  });

  it('accepts a commit whose secrets appear only in removed lines', () => {
    stage('config.js', `const gh = '${GITHUB_TOKEN}';\nconst password = "${FAKE_PASSWORD}";\nconst a = 1;\n`); // secret-check: allow
    git('commit', '-q', '--no-verify', '-m', 'seed');
    stage('config.js', 'const a = 2;\n');

    expectAccepted(runHook());
  });

  it('matches token formats case-sensitively, so ordinary words are accepted', () => {
    stage('README.md', 'Regions: AsiaPacificHeadquarters2026 and Skiing-season-holiday-calendar\n');

    expectAccepted(runHook());
  });

  it('reports the real path of files with spaces or non-ASCII characters in their name', () => {
    stage('my notes.txt', `ok\n${GITHUB_TOKEN}\n`);
    stage('café.txt', `${GITHUB_TOKEN}\n`);

    const { status, output } = runHook();

    expect(status).not.toBe(0);
    expect(output).toContain('my notes.txt:2 matches GitHub token');
    expect(output).toContain('café.txt:1 matches GitHub token');
  });

  it('scans an added line whose content looks like a diff file header', () => {
    stage('notes.txt', `++ b/x ${GITHUB_TOKEN}\n`);

    const { status, output } = runHook();

    expect(status).not.toBe(0);
    expect(output).toContain('notes.txt:1 matches GitHub token');
  });

  it.each([
    ['client_secret = "Zq8vLp2mRt7x"', 'secret assignment'], // secret-check: allow
    ['access_token: "Zq8vLp2mRt7x"', 'token assignment'], // secret-check: allow
    ['DB_PASSWORD="Zq8vLp2mRt7x"', 'password assignment'], // secret-check: allow
    ['apiKey: "Zq8vLp2mRt7x"', 'api_key assignment'], // secret-check: allow
  ])('blocks a prefixed or camelCase key: %s', (line, patternName) => {
    stage('settings.env', `${line}\n`);

    const { status, output } = runHook();

    expect(status).not.toBe(0);
    expect(output).toContain(`settings.env:1 matches ${patternName}`);
  });
});
