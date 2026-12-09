// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createLibraryExternal } from './libraryExternals.js';

const pkg = {
  dependencies: { sileo: '^0.1.4', 'date-holidays': '^3.26.11', 'react-icons': '^5.4.0' },
  peerDependencies: { react: '^19.0.0' },
};

describe('createLibraryExternal', () => {
  const isExternal = createLibraryExternal(pkg);

  it.each(['react', 'sileo', 'date-holidays', 'react-icons'])(
    'treats the declared package %s as external',
    (id) => expect(isExternal(id)).toBe(true),
  );

  it.each(['react/jsx-runtime', 'react-icons/fa', 'sileo/styles.css'])(
    'treats the subpath %s of a declared package as external',
    (id) => expect(isExternal(id)).toBe(true),
  );

  it.each(['./hooks/useToast.jsx', '/workspaces/app/src/index.js', 'reactive-lib', 'motion', 'react-iconsx/fa'])(
    'bundles %s, which is not a declared package',
    (id) => expect(isExternal(id)).toBe(false),
  );

  it('works when package.json has no peerDependencies', () => {
    const external = createLibraryExternal({ dependencies: { axios: '^1.7.9' } });
    expect(external('axios')).toBe(true);
    expect(external('react')).toBe(false);
  });
});

describe("the package's own package.json", () => {
  const realPkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const isExternal = createLibraryExternal(realPkg);
  const declared = [...Object.keys(realPkg.dependencies), ...Object.keys(realPkg.peerDependencies)];

  it.each(declared)('keeps %s external, with its subpaths', (name) => {
    expect(isExternal(name)).toBe(true);
    expect(isExternal(`${name}/subpath`)).toBe(true);
  });

  it('bundles the library sources', () => {
    expect(isExternal('/workspaces/thecore-auth/src/index.js')).toBe(false);
  });
});
