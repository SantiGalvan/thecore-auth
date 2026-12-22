// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// La config si legge come testo: niente parser YAML tra le dipendenze solo per questo test.
const config = readFileSync(new URL('../.github/dependabot.yml', import.meta.url), 'utf8');

// I blocchi degli ecosistemi: da ogni riga `- package-ecosystem:` fino alla successiva.
const blocks = config.split(/^ {2}- package-ecosystem:/m).slice(1);

// Un ecosistema assente fa fallire il test che lo chiede, invece di diventare una stringa vuota.
const ecosystem = (name) => {
  const block = blocks.find((b) => b.trim().startsWith(`"${name}"`));
  if (!block) throw new Error(`no "${name}" ecosystem in .github/dependabot.yml`);
  return block;
};

const WEEKLY_ON_MONDAY = /schedule:\n {6}interval: "weekly"\n {6}day: "monday"/;

describe('Dependabot config of thecore-auth', () => {
  const npm = ecosystem('npm');

  it('proposes npm updates weekly on Monday', () => {
    expect(npm).toMatch(WEEKLY_ON_MONDAY);
  });

  it.each(['npm', 'github-actions'])('writes %s commit messages in Conventional Commits format', (name) => {
    // "chore(deps): bump …" / "chore(deps-dev): bump …" come chiede AGENTS.md §2.4.
    expect(ecosystem(name)).toMatch(/commit-message:\n {6}prefix: "chore"\n {6}include: "scope"/);
  });

  it('keeps the GitHub Actions of the workflows up to date weekly on Monday', () => {
    expect(ecosystem('github-actions')).toMatch(WEEKLY_ON_MONDAY);
  });

  it('groups every GitHub Actions update, majors included, in one pull request', () => {
    // Senza `update-types` il gruppo raccoglie anche i major; `"*"` prende ogni action (ADR 0007).
    const groups = ecosystem('github-actions').match(/\n {4}groups:\n((?: {6,}.*\n?)+)/)?.[1];
    expect(groups).toBe('      github-actions:\n        patterns: ["*"]\n');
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

  it('leaves every npm major update in its own pull request', () => {
    // Un gruppo con "major" raccoglierebbe i major: nessun gruppo deve nominarlo.
    expect(npm).not.toMatch(/update-types: \[[^\]]*"major"/);
  });
});
