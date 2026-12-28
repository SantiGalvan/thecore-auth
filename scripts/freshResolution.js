#!/usr/bin/env node
// Calcola la fresh resolution (CONTEXT.md): le versioni delle Runtime dependency che un'app host
// otterrebbe installando oggi thecore-auth, risolte dai soli range di dependencies e peerDependencies.
//
// Con --floors risolve invece i floor (CONTEXT.md): le sole dipendenze condivise, ognuna alla versione più
// bassa che il suo range ammette; le loro transitive restano alle versioni più recenti. Un advisory su
// quelle versioni dice che il range in peerDependencies deve salire (ADR 0004, #498).
//
// Uso: node scripts/freshResolution.js [--floors] --out <dir>   (dalla root del pacchetto)
// Scrive in <dir>, che non deve esistere, un package.json ridotto a nome, versione e quelle dipendenze, e il
// package-lock.json che npm ne ricava. SBOM, audit e licence check giudicano poi quella directory con
// `--dir`. Lo usa solo il controllo notturno: non fa da gate al publish (ADR 0007, decisione 3).
// Exit code: 0 con la directory su stdout, 1 con il motivo su stderr.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import semver from 'semver';

const { values } = parseArgs({ options: { out: { type: 'string' }, floors: { type: 'boolean', default: false } } });
const label = values.floors ? 'Floor resolution' : 'Fresh resolution';

// Esce con exit code 1 stampando il motivo su stderr.
const fail = (reason) => {
  console.error(`${label} failed: ${reason}`);
  process.exit(1);
};

if (!values.out) fail('missing --out <dir>');

const out = resolve(values.out);
// Fuori dal checkout, che deve restare com'è.
const fromCheckout = relative(process.cwd(), out);
if (!isAbsolute(fromCheckout) && fromCheckout.split(sep)[0] !== '..') fail(`${out} must be outside the checkout`);
// Un lockfile rimasto lì terrebbe ferme le versioni.
if (existsSync(out)) fail(`${out} already exists`);

// La versione più bassa ammessa dal range di ogni dipendenza condivisa. Un range senza minimo (un tag, un
// url) non si può giudicare: fallisce invece di passare.
const floorsOf = (peerDependencies = {}) => {
  const floors = Object.entries(peerDependencies).map(([name, range]) => {
    if (!semver.validRange(range)) fail(`the range "${range}" of ${name} has no lowest version`);
    return [name, semver.minVersion(range).version];
  });
  if (floors.length === 0) fail('package.json has no peerDependencies');
  return Object.fromEntries(floors);
};

const { name, version, dependencies, peerDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
const manifest = values.floors
  ? { name, version, peerDependencies: floorsOf(peerDependencies) }
  : { name, version, dependencies, peerDependencies };
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);

// --package-lock-only non scarica né installa pacchetti e --ignore-scripts esclude ogni script: un
// pacchetto compromesso non esegue codice. --prefer-online: la cache di npm può avere versioni vecchie.
// --loglevel=error: sotto `npm run --silent` npm erediterebbe loglevel=silent e fallirebbe senza motivo.
const result = spawnSync(
  'npm',
  ['install', '--package-lock-only', '--ignore-scripts', '--prefer-online', '--no-audit', '--no-fund', '--loglevel=error'],
  { cwd: out, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
);
if (result.status !== 0) fail(`npm install in ${out}: ${result.stderr || result.error?.message}`);
if (!existsSync(join(out, 'package-lock.json'))) fail(`npm wrote no package-lock.json in ${out}`);

console.log(`${label} written to ${out}.`);
if (values.floors) {
  const floors = Object.entries(manifest.peerDependencies).map(([dependency, floor]) => `${dependency}@${floor}`);
  console.log(`Floors: ${floors.join(', ')}.`);
}
