#!/usr/bin/env node
// Genera l'SBOM CycloneDX delle sole Runtime dependency: le dependencies e le peerDependencies della
// root e tutti i loro pacchetti transitivi, senza le devDependencies.
//
// Non usa `npm sbom --omit=dev`: quel filtro (`:root *:not(.dev)`) scarta ogni pacchetto raggiunto
// anche da un solo edge dev, e sull'albero reale perde axios, react, tslib e altri. Qui si parte
// dall'SBOM completo e si tengono i pacchetti raggiungibili dalla root seguendo package-lock.json.
//
// Uso: node scripts/runtimeSbom.js [--out <path>]   (senza --out scrive su stdout)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

// La proprietà con cui npm registra in ogni componente il suo percorso in node_modules.
const PATH_PROPERTY = 'cdx:npm:package:path';

// Risolve `name` come fa Node: prima nel node_modules del pacchetto `from`, poi risalendo.
const resolvePath = (packages, from, name) => {
  let dir = from;
  for (;;) {
    const candidate = `${dir ? `${dir}/` : ''}node_modules/${name}`;
    if (packages[candidate]) return candidate;
    if (!dir) return null;
    const parent = dir.lastIndexOf('/node_modules/');
    dir = parent === -1 ? '' : dir.slice(0, parent);
  }
};

// Percorsi in node_modules dei pacchetti runtime: visita in ampiezza da dependencies +
// peerDependencies della root, seguendo dependencies, optionalDependencies e peerDependencies.
// Una dipendenza assente dal lockfile (opzionale non installata) viene saltata.
const runtimePaths = (lock) => {
  const { packages } = lock;
  const root = packages[''];
  const seen = new Set();
  const queue = [];
  const visit = (from, deps = {}) => {
    for (const name of Object.keys(deps)) {
      const path = resolvePath(packages, from, name);
      if (path && !seen.has(path)) {
        seen.add(path);
        queue.push(path);
      }
    }
  };
  visit('', root.dependencies);
  visit('', root.peerDependencies);
  while (queue.length > 0) {
    const path = queue.shift();
    const node = packages[path];
    visit(path, node.dependencies);
    visit(path, node.optionalDependencies);
    visit(path, node.peerDependencies);
  }
  return seen;
};

// Esportata anche per l'audit runtime, che confronta gli stessi percorsi con i `nodes` di npm audit.
export const packagePath = (component) => component.properties?.find((p) => p.name === PATH_PROPERTY)?.value;

// Costruisce l'SBOM runtime del progetto in `cwd` (deve avere package.json e package-lock.json).
export const buildRuntimeSbom = (cwd) => {
  let full;
  try {
    full = execFileSync('npm', ['sbom', '--package-lock-only', '--sbom-format', 'cyclonedx'], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    throw new Error(`npm sbom failed in ${cwd}: ${error.stderr || error.message}`);
  }
  const sbom = JSON.parse(full);
  const lock = JSON.parse(readFileSync(join(cwd, 'package-lock.json'), 'utf8'));
  const keep = runtimePaths(lock);

  const components = sbom.components.filter((c) => keep.has(packagePath(c)));
  const refs = new Set([sbom.metadata.component['bom-ref'], ...components.map((c) => c['bom-ref'])]);
  const dependencies = (sbom.dependencies ?? [])
    .filter((d) => refs.has(d.ref))
    .map((d) => ({ ...d, dependsOn: (d.dependsOn ?? []).filter((ref) => refs.has(ref)) }));
  // Con --package-lock-only npm dà alla root il nome della cartella: si usa quello di package.json,
  // che sbom:verify confronta con metadata.component (ADR 0008).
  const { name } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
  const metadata = { ...sbom.metadata, component: { ...sbom.metadata.component, name } };
  return { ...sbom, metadata, components, dependencies };
};

// Eseguito come CLI (non importato dal licence check).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { out: { type: 'string' } } });
  let sbom;
  try {
    sbom = buildRuntimeSbom(process.cwd());
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  const json = `${JSON.stringify(sbom, null, 2)}\n`;
  if (values.out) {
    writeFileSync(values.out, json);
    console.log(`Runtime SBOM written to ${values.out} (${sbom.components.length} components).`);
  } else {
    process.stdout.write(json);
  }
}
