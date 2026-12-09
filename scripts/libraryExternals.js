/**
 * Builds the Rollup `external` predicate for the library build from package.json.
 *
 * Every `dependencies` and `peerDependencies` entry is imported by the bundle instead of
 * being copied into it, bare (`react`) or through a subpath (`react/jsx-runtime`,
 * `react-icons/fa`). The host app installs those packages anyway, so its bundler resolves
 * and tree-shakes them once, and React's JSX runtime follows the host's build mode.
 * A dependency added later is excluded without touching the Vite config.
 */
export const createLibraryExternal = ({ dependencies = {}, peerDependencies = {} }) => {
  const packages = [...Object.keys(dependencies), ...Object.keys(peerDependencies)];
  return (id) => packages.some((name) => id === name || id.startsWith(`${name}/`));
};
