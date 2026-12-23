// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import semver from 'semver';

// Le dipendenze condivise portano un context o uno stato React che deve essere unico nella host app, quindi la
// host app ne installa una sola copia, accanto a thecore-auth: sono peer dependencies (ADR 0004).
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

describe('shared dependencies in package.json', () => {
  it.each([
    ['react', '^19.0.0'],
    ['react-dom', '^19.0.0'],
    ['react-router-dom', '^7.18.5'],
  ])('declares %s as a peer dependency at %s', (name, range) => {
    expect(pkg.peerDependencies[name]).toBe(range);
    expect(pkg.dependencies[name], `${name} must not also be a regular dependency`).toBeUndefined();
  });

  // La versione dev può salire per gli advisory (#310), ma deve restare dentro il range peer:
  // i test e la demo girano su una versione che anche la host app può installare.
  it('keeps react-router-dom in devDependencies, within the peer range, for the tests and the demo app', () => {
    const devRange = pkg.devDependencies['react-router-dom'];

    expect(devRange).toBeDefined();
    expect(
      semver.satisfies(semver.minVersion(devRange), pkg.peerDependencies['react-router-dom']),
      `devDependency react-router-dom ${devRange} must sit inside the peer range`,
    ).toBe(true);
  });
});
