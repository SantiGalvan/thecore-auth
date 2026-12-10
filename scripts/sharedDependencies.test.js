// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Shared dependencies carry a React context or state that must be unique in the host app, so the
// host app installs one copy of them, next to thecore-auth: they are peer dependencies (ADR 0004).
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

describe('shared dependencies in package.json', () => {
  it.each([
    ['react', '^19.0.0'],
    ['react-dom', '^19.0.0'],
    ['react-router-dom', '^7.1.3'],
  ])('declares %s as a peer dependency at %s', (name, range) => {
    expect(pkg.peerDependencies[name]).toBe(range);
    expect(pkg.dependencies[name], `${name} must not also be a regular dependency`).toBeUndefined();
  });

  it('keeps react-router-dom in devDependencies for the tests and the demo app', () => {
    expect(pkg.devDependencies['react-router-dom']).toBe('^7.1.3');
  });
});
