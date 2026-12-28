#!/usr/bin/env node
// Genera l'SBOM CycloneDX delle sole Runtime dependency: le dependencies e le peerDependencies della
// root e tutti i loro pacchetti transitivi, senza le devDependencies.
//
// Non usa `npm sbom --omit=dev`: quel filtro (`:root *:not(.dev)`) scarta ogni pacchetto raggiunto
// anche da un solo edge dev, e sull'albero reale perde axios, react, tslib e altri. Qui si parte
// dall'SBOM completo e si tengono i pacchetti raggiungibili dalla root seguendo package-lock.json.
//
// Uso: node scripts/runtimeSbom.js [--dir <dir>] [--out <path>]
// Legge il progetto in --dir, o nella directory corrente; senza --out scrive su stdout.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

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

// Percorsi delle dipendenze che la root dichiara, per nome: dependencies e peerDependencies.
// Una dipendenza assente dal lockfile (opzionale non installata) viene saltata, qui e nella visita.
const declaredPaths = (packages) => {
  const root = packages[''] ?? {};
  const names = Object.keys({ ...root.dependencies, ...root.peerDependencies });
  return new Map(names.map((name) => [name, resolvePath(packages, '', name)]).filter(([, path]) => path));
};

// Percorsi raggiunti da `start` in ampiezza, seguendo dependencies, optionalDependencies e
// peerDependencies, senza entrare nei percorsi di `skip`.
const reachablePaths = (packages, start, skip = new Set()) => {
  const seen = new Set(start);
  const queue = [...seen];
  while (queue.length > 0) {
    const from = queue.shift();
    const { dependencies, optionalDependencies, peerDependencies } = packages[from];
    for (const name of Object.keys({ ...dependencies, ...optionalDependencies, ...peerDependencies })) {
      const path = resolvePath(packages, from, name);
      if (path && !seen.has(path) && !skip.has(path)) {
        seen.add(path);
        queue.push(path);
      }
    }
  }
  return seen;
};

// Percorsi in node_modules dei pacchetti runtime: tutto ciò che si raggiunge dalle dipendenze dichiarate.
// Senza la voce della root l'insieme sarebbe vuoto, e audit e licence check passerebbero sul nulla.
const runtimePaths = ({ packages }) => {
  if (!packages['']) throw new Error('package-lock.json has no root entry');
  return reachablePaths(packages, declaredPaths(packages).values());
};

// Chiave `name@version` della voce del lockfile al percorso `path`, con il nome preso dal percorso in
// node_modules: anche per un alias è il nome che npm scrive nel componente (il nome reale va solo nel
// `bom-ref`). npm 11 non scrive più nell'SBOM il percorso di ogni componente (`cdx:npm:package:path`)
// e fonde in un solo componente le copie identiche installate in percorsi diversi: la coppia nome e
// versione è l'identità che npm 10 e npm 11 hanno in comune (#405).
// Esportata anche per l'audit runtime, che traduce così i `nodes` di npm audit.
export const lockEntryKey = (packages, path) => {
  const entry = packages[path];
  if (!entry) return undefined;
  const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
  return `${name}@${entry.version}`;
};

// Per ogni pacchetto transitivo (`name@version`), i nomi delle dipendenze dichiarate che lo portano: sono
// le righe di package.json da cambiare per un advisory su quel pacchetto (#498). La visita non attraversa
// un'altra dipendenza dichiarata, che ha il suo range. Una dipendenza dichiarata non ha voce: si
// nomina da sé.
export const declaredOrigins = (packages) => {
  const declared = declaredPaths(packages);
  const declaredSet = new Set(declared.values());
  const origins = new Map();
  for (const [name, start] of declared) {
    for (const path of reachablePaths(packages, [start], declaredSet)) {
      const key = lockEntryKey(packages, path);
      origins.set(key, (origins.get(key) ?? new Set()).add(name));
    }
  }
  for (const path of declaredSet) origins.delete(lockEntryKey(packages, path));
  return origins;
};

// Chiave `name@version` di un componente dell'SBOM, dai suoi campi e non dal `bom-ref`, il cui formato
// cambia tra le versioni di npm.
export const componentKey = (component) => `${component.name}@${component.version}`;

// Costruisce l'SBOM runtime del progetto in `cwd` (deve avere package.json e package-lock.json).
export const buildRuntimeSbom = (cwd) => {
  let full;
  try {
    // --loglevel=error: sotto `npm run --silent` npm erediterebbe loglevel=silent e fallirebbe senza motivo.
    full = execFileSync('npm', ['sbom', '--package-lock-only', '--sbom-format', 'cyclonedx', '--loglevel=error'], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    throw new Error(`npm sbom failed in ${cwd}: ${error.stderr || error.message}`, { cause: error });
  }
  const sbom = JSON.parse(full);
  const lock = JSON.parse(readFileSync(join(cwd, 'package-lock.json'), 'utf8'));
  const keep = new Set([...runtimePaths(lock)].map((path) => lockEntryKey(lock.packages, path)));

  const components = sbom.components.filter((c) => keep.has(componentKey(c)));
  // Ogni Runtime dependency del lockfile deve avere il suo componente: un SBOM che ne perde anche uno
  // farebbe passare licence check e audit su un perimetro incompleto, come lo 0 di npm 11 (#405).
  const found = new Set(components.map(componentKey));
  const missing = [...keep].filter((key) => !found.has(key)).sort();
  if (missing.length > 0) {
    throw new Error(`npm sbom left out ${missing.length} runtime dependencies of package-lock.json: ${missing.join(', ')}`);
  }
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
  const { values } = parseArgs({ options: { dir: { type: 'string' }, out: { type: 'string' } } });
  let sbom;
  try {
    sbom = buildRuntimeSbom(values.dir ?? process.cwd());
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
