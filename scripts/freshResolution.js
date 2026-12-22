#!/usr/bin/env node
// Calcola la fresh resolution (CONTEXT.md): le versioni delle Runtime dependency che un'app host
// otterrebbe installando oggi thecore-auth, risolte dai soli range di dependencies e peerDependencies.
//
// Uso: node scripts/freshResolution.js --out <dir>   (dalla root del pacchetto)
// Scrive in <dir>, che non deve esistere, un package.json ridotto a nome, versione e quei range, e il
// package-lock.json che npm ne ricava. SBOM, audit e licence check giudicano poi quella directory con
// `--dir`. Lo usa solo il controllo notturno: non fa da gate al publish (ADR 0007, decisione 3).
// Exit code: 0 con la directory su stdout, 1 con il motivo su stderr.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';

// Esce con exit code 1 stampando il motivo su stderr.
const fail = (reason) => {
  console.error(`Fresh resolution failed: ${reason}`);
  process.exit(1);
};

const { values } = parseArgs({ options: { out: { type: 'string' } } });
if (!values.out) fail('missing --out <dir>');

const out = resolve(values.out);
// Fuori dal checkout, che deve restare com'è.
const fromCheckout = relative(process.cwd(), out);
if (!isAbsolute(fromCheckout) && fromCheckout.split(sep)[0] !== '..') fail(`${out} must be outside the checkout`);
// Un lockfile rimasto lì terrebbe ferme le versioni.
if (existsSync(out)) fail(`${out} already exists`);

const { name, version, dependencies, peerDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'package.json'), `${JSON.stringify({ name, version, dependencies, peerDependencies }, null, 2)}\n`);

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

console.log(`Fresh resolution written to ${out}.`);
