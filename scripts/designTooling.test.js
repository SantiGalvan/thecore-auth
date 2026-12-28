// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Config contract test sugli strumenti di design (#501): il plugin impeccable esegue i suoi hook a ogni
// sessione e a ogni modifica, quindi una versione nuova deve arrivare solo da una pull request.
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('impeccable in the project settings', () => {
  const settings = JSON.parse(read('.claude/settings.json'));

  // Il marketplace ha un nome proprio: con il nome `impeccable`, una dichiarazione senza versione nei
  // settings utente vincerebbe su questa e installerebbe l'ultima versione.
  it('is enabled only from the marketplace declared by the project', () => {
    const enabled = Object.keys(settings.enabledPlugins).filter((id) => id.startsWith('impeccable@'));

    expect(enabled).toEqual(['impeccable@thecore-auth']);
    expect(settings.enabledPlugins['impeccable@thecore-auth']).toBe(true);
  });

  it('is pinned to a release tag and to its full commit SHA', () => {
    const { source } = settings.extraKnownMarketplaces['thecore-auth'];
    const plugin = source.plugins.find(({ name }) => name === 'impeccable');

    expect(plugin.source.ref).toMatch(/^skill-v\d+\.\d+\.\d+$/);
    expect(plugin.source.sha).toMatch(/^[0-9a-f]{40}$/);
  });
});

describe('impeccable project files', () => {
  // `git check-ignore` legge le regole vere: esce con 0 se il path è ignorato, con 1 se non lo è.
  const isIgnored = (path) => {
    const { status } = spawnSync('git', ['check-ignore', '--quiet', '--no-index', path], { cwd: root });
    expect([0, 1]).toContain(status);
    return status === 0;
  };

  it('turns telemetry off in the shared configuration', () => {
    expect(JSON.parse(read('.impeccable/config.json')).telemetry).toBe(false);
  });

  it.each([
    '.impeccable/config.local.json',
    '.impeccable/hook.cache.json',
    '.impeccable/hook.pending.json',
    '.impeccable/history/entry.json',
    '.impeccable/live/server.json',
    '.impeccable/live/sessions/session.json',
    '.impeccable/critique/snapshot.md',
  ])('ignores the runtime file %s', (path) => {
    expect(isIgnored(path)).toBe(true);
  });

  it.each([
    '.impeccable/config.json',
    '.impeccable/design.json',
    '.impeccable/surfaces/login.md',
    '.impeccable/live/config.json',
    '.impeccable/critique/ignore.md',
  ])('tracks the shared file %s', (path) => {
    expect(isIgnored(path)).toBe(false);
  });
});

describe('the dev container browser', () => {
  it('is installed when the container is created', () => {
    const [, command] = read('.devcontainer/devcontainer.json').match(/^\s*"postCreateCommand":\s*"(.*)"/m);

    expect(command).toMatch(/apt-get install [^&]*\bchromium\b/);
  });
});
