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
});
