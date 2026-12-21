// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import semver from 'semver';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

describe('package.json of thecore-auth', () => {
  // Tre script di bump (ADR 0009): la major chiede conferma prima di `npm version major` (#380).
  it('declares the patch, minor and confirmed major bump scripts', () => {
    expect(pkg.scripts['increment-version']).toBe('npm version patch && git push');
    expect(pkg.scripts['increment-version:minor']).toBe('npm version minor && git push');
    expect(pkg.scripts['increment-version:major']).toBe(
      'node ./scripts/confirmMajorBump.js && npm version major && git push',
    );
  });

  // La major di Node del toolchain è una scelta solo di sviluppo (#399, ADR 0015): un campo engines
  // vincolerebbe le host app.
  it('declares no engines field', () => {
    expect(pkg).not.toHaveProperty('engines');
  });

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

  // 4.2.2 è la prima versione di @tailwindcss/vite che accetta Vite 8 come peer dependency (#344).
  it('declares a @tailwindcss/vite minimum that accepts Vite 8', () => {
    const minimum = semver.minVersion(pkg.devDependencies['@tailwindcss/vite']);

    expect(semver.gte(minimum, '4.2.2'), `declared minimum ${minimum}`).toBe(true);
  });

  // @vitest/coverage-v8 fissa come peer la versione esatta di vitest: due versioni diverse rompono
  // npm ci con ERESOLVE, quindi si aggiornano insieme (#401).
  it('declares the same version for vitest and @vitest/coverage-v8', () => {
    expect(pkg.devDependencies['@vitest/coverage-v8']).toBe(pkg.devDependencies.vitest);
  });

  // Range dichiarati uguali non bastano se il lockfile deriva: il vitest installato deve essere
  // proprio quello che il coverage-v8 installato chiede come peer (#401).
  it('installs the vitest version that the installed @vitest/coverage-v8 pins as peer', () => {
    const installed = (name) => JSON.parse(
      readFileSync(new URL(`../node_modules/${name}/package.json`, import.meta.url), 'utf8'),
    );

    expect(installed('@vitest/coverage-v8').peerDependencies.vitest).toBe(installed('vitest').version);
  });

  // Il plugin installato deve accettare la major di Vite dichiarata: un bump di Vite che il plugin non
  // accetta ancora fallisce qui, non con ERESOLVE in npm ci (#344).
  it('installs a @tailwindcss/vite whose peer range accepts the declared Vite', () => {
    const plugin = JSON.parse(
      readFileSync(new URL('../node_modules/@tailwindcss/vite/package.json', import.meta.url), 'utf8'),
    );

    expect(semver.intersects(plugin.peerDependencies.vite, pkg.devDependencies.vite)).toBe(true);
  });
});
