// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Il template che setup-deploy copia nelle host app come loro .gitlab-ci.yml.
const template = readFileSync(new URL('../deploy-scripts/templates/.gitlab-ci.yml', import.meta.url), 'utf8');
const commands = template
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line.startsWith('- '))
  .map((line) => line.slice(2).trim());

// I comandi `script:` di un job di primo livello, in ordine. Un item `- |` diventa un unico comando con
// tutto il suo blocco, come lo esegue GitLab.
const jobScript = (job) => {
  const lines = template.split('\n');
  const start = lines.indexOf(`${job}:`);
  const end = lines.findIndex((line, i) => i > start && /^\S/.test(line));
  const body = lines.slice(start + 1, end === -1 ? undefined : end);
  const scriptAt = body.findIndex((line) => line.trim() === 'script:');
  const script = [];
  let block = null;
  for (const line of body.slice(scriptAt + 1)) {
    const item = line.match(/^ {4}- (.*)$/);
    if (item) {
      block = item[1] === '|' ? [] : null;
      script.push(block ?? item[1]);
    } else if (block && /^ {6}/.test(line)) {
      block.push(line.slice(6));
    } else if (block && line.trim() === '') {
      block.push('');
    }
  }
  return script.map((command) => (Array.isArray(command) ? command.join('\n').trimEnd() : command));
};

const deployScript = jobScript('deploy');

// Esegue il setup SSH del job di deploy (da `mkdir -p ~/.ssh` fino al loop delle installazioni) in una
// shell POSIX con HOME in una directory temporanea, e ne restituisce lo stdout.
const runSshSetup = (home, env) => {
  const first = deployScript.indexOf('mkdir -p ~/.ssh');
  const last = deployScript.findIndex((command) => command.startsWith('for i in'));
  const script = deployScript.slice(first, last).join('\n');
  return execFileSync('sh', ['-e', '-c', script], {
    env: { PATH: process.env.PATH, HOME: home, SSH_PRIVATE_KEY: 'fake-key', ...env },
    encoding: 'utf8',
  });
};

const KNOWN_HOSTS = '[deploy.example.com]:2222 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFakeHostKeyForTests';

describe('GitLab CI deploy job: deploy host SSH key (#266)', () => {
  let home;
  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'deploy-ssh-'));
  });
  afterEach(() => {
    rmSync(home, { recursive: true, force: true });
  });

  it('verifies the deploy host key against SSH_KNOWN_HOSTS when it is set', () => {
    runSshSetup(home, { SSH_KNOWN_HOSTS: KNOWN_HOSTS });

    const config = readFileSync(join(home, '.ssh/config'), 'utf8');
    expect(config).toMatch(/StrictHostKeyChecking yes/);
    expect(config).not.toMatch(/StrictHostKeyChecking no/);
    expect(readFileSync(join(home, '.ssh/known_hosts'), 'utf8').trim()).toBe(KNOWN_HOSTS);
  });

  it('keeps deploying without a host key check, with a warning, when SSH_KNOWN_HOSTS is not set', () => {
    const output = runSshSetup(home, {});

    expect(readFileSync(join(home, '.ssh/config'), 'utf8')).toMatch(/StrictHostKeyChecking no/);
    expect(output).toMatch(/WARNING: SSH_KNOWN_HOSTS is not set/);
    expect(output).toMatch(/ssh-keyscan -p <port> <host>/);
  });

  it('treats an empty SSH_KNOWN_HOSTS as not set', () => {
    const output = runSshSetup(home, { SSH_KNOWN_HOSTS: '' });

    expect(readFileSync(join(home, '.ssh/config'), 'utf8')).toMatch(/StrictHostKeyChecking no/);
    expect(output).toMatch(/WARNING: SSH_KNOWN_HOSTS is not set/);
  });
});

describe('GitLab CI deploy job: registry password (#266)', () => {
  it('sends the registry password to the deploy host through ssh stdin, never in a remote command', () => {
    const passwordLines = deployScript
      .flatMap((command) => command.split('\n'))
      .filter((line) => line.includes('CI_REGISTRY_PASSWORD'))
      .map((line) => line.trim());

    expect(passwordLines.length).toBeGreaterThan(0);
    for (const line of passwordLines) {
      // La password è solo lo stdin di una chiamata ssh il cui comando remoto la legge da stdin.
      const [producer, ...consumers] = line.split('|');
      const consumer = consumers.join('|');
      expect(producer.trim()).toBe(`printf '%s' "$CI_REGISTRY_PASSWORD"`);
      expect(consumer).toMatch(/^\s*ssh\s/);
      expect(consumer).toMatch(/docker login .*--password-stdin/);
      expect(consumer).not.toMatch(/CI_REGISTRY_PASSWORD/);
    }
  });

  it('leaves the build job registry login as it was', () => {
    expect(jobScript('build')).toContain(
      'echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"',
    );
  });
});

describe('GitLab CI deploy template', () => {
  it('does not set NODE_ENV for the whole job', () => {
    expect(template).not.toMatch(/^\s*NODE_ENV\s*:/m);
  });

  it('keeps the plain npm install, which installs devDependencies (Vite)', () => {
    expect(commands).toContain('npm install');
  });

  it('builds the host app in production mode', () => {
    expect(commands).toContain('NODE_ENV=production npm run build');
    expect(commands).not.toContain('npm run build');
  });
});
