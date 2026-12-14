// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

describe('package.json of thecore-auth', () => {
  // Un nome sia in dependencies sia in devDependencies porta Dependabot a toglierlo dalla root del
  // lockfile: l'SBOM runtime lo perde e audit e licence check non lo giudicano più (#310).
  it('lists no internal dependency among the devDependencies too', () => {
    const duplicated = Object.keys(pkg.dependencies).filter((name) => name in pkg.devDependencies);

    expect(duplicated).toEqual([]);
  });

  // Nessun file del repo consuma i tipi di React: arrivavano dal template Vite e il loro bump
  // rompeva npm ci con ERESOLVE (#299). VS Code scarica da solo i tipi per i JSDoc (#341).
  it('declares no React type package', () => {
    const declared = Object.keys({
      ...pkg.dependencies,
      ...pkg.devDependencies,
      ...pkg.peerDependencies,
    });

    expect(declared).not.toContain('@types/react');
    expect(declared).not.toContain('@types/react-dom');
  });
});
