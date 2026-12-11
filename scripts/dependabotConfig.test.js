// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

const CONFIG = new URL('../.github/dependabot.yml', import.meta.url);

// La config si legge come testo: niente parser YAML tra le dipendenze solo per questo test.
const config = existsSync(CONFIG) ? readFileSync(CONFIG, 'utf8') : '';

// Il blocco di un ecosistema: dalla sua riga `- package-ecosystem:` fino al prossimo ecosistema.
const ecosystem = (name) => {
  const blocks = config.split(/^ {2}- package-ecosystem:/m).slice(1);
  const block = blocks.find((b) => b.trim().startsWith(`"${name}"`));
  return block ?? '';
};

const WEEKLY_ON_MONDAY = /schedule:\n {6}interval: "weekly"\n {6}day: "monday"/;

describe('Dependabot config of thecore-auth', () => {
  const npm = ecosystem('npm');

  it('proposes npm updates weekly on Monday', () => {
    expect(npm).toMatch(WEEKLY_ON_MONDAY);
  });

  it('keeps the GitHub Actions of the workflows up to date weekly on Monday', () => {
    expect(ecosystem('github-actions')).toMatch(WEEKLY_ON_MONDAY);
  });

  it('ignores the semver-major updates of ua-parser-js (2.x is AGPL-3.0-or-later, #276)', () => {
    expect(npm).toMatch(
      /- dependency-name: "ua-parser-js"\n\s+update-types: \["version-update:semver-major"\]/,
    );
  });

  it('groups the runtime minor and patch updates in one pull request', () => {
    expect(npm).toMatch(
      /\n {6}runtime:\n {8}dependency-type: "production"\n {8}update-types: \["minor", "patch"\]/,
    );
  });

  it('groups the dev minor and patch updates in another pull request', () => {
    expect(npm).toMatch(
      /\n {6}dev:\n {8}dependency-type: "development"\n {8}update-types: \["minor", "patch"\]/,
    );
  });

  it('leaves every major update in its own pull request', () => {
    // Un gruppo con "major" raccoglierebbe i major: nessun gruppo deve nominarlo.
    expect(npm).not.toMatch(/update-types: \[[^\]]*"major"/);
  });
});
