// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Il template che setup-deploy copia nelle host app come loro .gitlab-ci.yml.
const template = readFileSync(new URL('../deploy-scripts/templates/.gitlab-ci.yml', import.meta.url), 'utf8');
const commands = template
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line.startsWith('- '))
  .map((line) => line.slice(2).trim());

// Il blocco di un job di primo livello (o di `variables`), senza righe di commento.
const jobBody = (job) => {
  const lines = template.split('\n');
  const start = lines.indexOf(`${job}:`);
  if (start === -1) return '';
  const end = lines.findIndex((line, i) => i > start && /^\S/.test(line) && !line.startsWith('#'));
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .filter((line) => !/^\s*#/.test(line))
    .join('\n');
};

// I comandi `script:` di un job di primo livello, in ordine. Un item `- |` diventa un unico comando con
// tutto il suo blocco, come lo esegue GitLab.
const jobScript = (job) => {
  const body = jobBody(job).split('\n');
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
    } else if (/^ {2}\S/.test(line)) {
      break;
    }
  }
  return script.map((command) => (Array.isArray(command) ? command.join('\n').trimEnd() : command));
};

const deployScript = jobScript('deploy');

// Gli elementi della lista `key:` di un job (`needs`, `dependencies`, `paths` degli artifacts...).
const listOf = (job, key) => {
  const lines = jobBody(job).split('\n');
  const at = lines.findIndex((line) => line.trim() === `${key}:`);
  if (at === -1) return [];
  const indent = lines[at].search(/\S/);
  const items = [];
  for (const line of lines.slice(at + 1)) {
    if (line.trim() === '') continue;
    if (line.search(/\S/) <= indent) break;
    const item = line.match(/^\s*- (.*)$/);
    if (item) items.push(item[1].replace(/\s+#.*$/, '').trim());
  }
  return items;
};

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

  it('builds the host app in production mode', () => {
    expect(jobScript('bundle')).toContain('NODE_ENV=production npm run build');
    expect(commands).not.toContain('npm run build');
  });
});

describe('GitLab CI deploy template: bundle job on Node 26 (#448)', () => {
  it('pins the Node image in the NODE_IMAGE variable, one line for the yearly Node review', () => {
    expect(jobBody('variables')).toMatch(/^\s+NODE_IMAGE: node:26-alpine$/m);
  });

  it('runs the bundle job on $NODE_IMAGE', () => {
    expect(jobBody('bundle')).toMatch(/^\s+image: \$NODE_IMAGE$/m);
  });

  it('installs the dependencies from the lockfile with npm ci, before the production build', () => {
    const script = jobScript('bundle');
    expect(script).toContain('npm ci');
    expect(script).not.toContain('npm install');
    expect(script.indexOf('npm ci')).toBeLessThan(script.indexOf('NODE_ENV=production npm run build'));
  });

  it('never deletes the lockfile', () => {
    expect(template).not.toMatch(/rm\b[^\n]*package-lock\.json/);
  });

  it('writes .npmrc before npm ci, for the GitLab and DHTMLX registries', () => {
    const script = jobScript('bundle');
    const npmrc = script.filter((command) => command.includes('.npmrc'));
    expect(npmrc.join('\n')).toMatch(/@dev:registry=/);
    expect(npmrc.join('\n')).toMatch(/@dhx:registry=/);
    for (const command of npmrc) expect(script.indexOf(command)).toBeLessThan(script.indexOf('npm ci'));
  });

  it('passes dist/ to the next jobs as an artifact, and never .npmrc', () => {
    expect(listOf('bundle', 'paths')).toEqual(['dist/']);
    expect(jobBody('bundle')).not.toMatch(/^\s+- \.npmrc$/m);
  });

  it('hands the image tag to the jobs without Node through a dotenv report', () => {
    const dotenv = jobBody('bundle').match(/^\s+dotenv: (\S+)$/m)?.[1];
    expect(dotenv).toBeDefined();
    const dir = mkdtempSync(join(tmpdir(), 'deploy-bundle-'));
    try {
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'host-app', version: '1.2.3' }));
      const writes = jobScript('bundle').filter((command) => command.includes(dotenv));
      execFileSync('sh', ['-e', '-c', writes.join('\n')], {
        cwd: dir,
        env: { PATH: process.env.PATH, CI_REGISTRY_IMAGE: 'registry.example.com/group/host-app' },
      });
      const variables = readFileSync(join(dir, dotenv), 'utf8');
      // Solo il tag: altri nomi generici (VERSION, NAME) cederebbero alle variabili CI/CD del progetto.
      expect(variables.trim()).toBe('IMAGE_TAG_FRONTEND=registry.example.com/group/host-app/frontend:1.2.3');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('GitLab CI deploy template: build job without Node (#448)', () => {
  it('runs after the bundle job and gets its artifacts', () => {
    expect(listOf('build', 'needs')).toEqual(['bundle']);
  });

  it('installs and runs no Node', () => {
    const build = jobScript('build').join('\n');
    expect(build).not.toMatch(/\bnodejs\b|\bnpm\b|\bnode\b/);
    expect(template).not.toMatch(/^before_script:/m);
  });

  it('builds the nginx image on Docker-in-Docker', () => {
    expect(jobBody('build')).toMatch(/^\s+image: docker:28\.0\.4$/m);
    expect(listOf('build', 'services')).toEqual(['docker:28.0.4-dind']);
    expect(jobScript('build')).toContain('docker build --no-cache --pull -t "${IMAGE_TAG_FRONTEND}" .');
  });

  it('stops before building an image with an empty tag', () => {
    const script = jobScript('build');
    const guard = script.findIndex((command) => command.startsWith('test -n "${IMAGE_TAG_FRONTEND}"'));
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(script.findIndex((command) => command.startsWith('docker build')));
    expect(() => execFileSync('sh', ['-c', script[guard]], { env: { PATH: process.env.PATH }, stdio: 'pipe' })).toThrow();
  });

  it('lets the deploy job read the image tag from the bundle job', () => {
    expect(listOf('deploy', 'dependencies')).toContain('bundle');
  });
});

describe('Dockerfile template (#448)', () => {
  it('serves dist/ with nginx 1.30 on Alpine', () => {
    const dockerfile = readFileSync(new URL('../deploy-scripts/templates/Dockerfile', import.meta.url), 'utf8');
    expect(dockerfile).toMatch(/^FROM nginx:1\.30-alpine$/m);
  });
});
