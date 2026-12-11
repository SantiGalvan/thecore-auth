/**
 * Costruisce dal package.json il predicato `external` di Rollup per la build della libreria.
 *
 * Ogni voce di `dependencies` e `peerDependencies` viene importata dal bundle invece di
 * esservi copiata, sia diretta (`react`) sia tramite subpath (`react/jsx-runtime`,
 * `react-icons/fa`). La host app installa comunque quei pacchetti, quindi il suo bundler li
 * risolve e ne fa il tree-shaking una sola volta, e il JSX runtime di React segue la build
 * mode dell'host.
 * Una dipendenza aggiunta in seguito viene esclusa senza toccare la config di Vite.
 */
export const createLibraryExternal = ({ dependencies = {}, peerDependencies = {} }) => {
  const packages = [...Object.keys(dependencies), ...Object.keys(peerDependencies)];
  return (id) => packages.some((name) => id === name || id.startsWith(`${name}/`));
};
