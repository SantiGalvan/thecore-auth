#!/usr/bin/env node
// Chiede conferma prima di un bump major (ADR 0009, #380): `npm run increment-version:major` lancia
// `npm version major` solo se questa CLI esce con 0, cioè solo se si risponde `y`. Un no, una riga vuota,
// stdin chiuso o qualunque altra risposta (anche `Y` o ` y `) escono con 1 e fermano la catena `&&`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';
import semver from 'semver';

// npm lancia gli script dalla root del pacchetto, quindi il package.json da leggere è quello della cwd.
const { version } = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
// semver.inc dà la stessa versione di `npm version major`, prerelease comprese (2.0.0-beta.1 → 2.0.0).
const next = semver.inc(version, 'major');

const rl = createInterface({ input: process.stdin, output: process.stdout });
let confirmed = false;

rl.question(`Major bump: ${version} → ${next}. Removals reach every host app. Continue? (y/n) `, (answer) => {
  confirmed = answer === 'y';
  rl.close();
});

// 'close' arriva anche se stdin si chiude senza una risposta: in quel caso confirmed resta false.
rl.on('close', () => {
  if (!confirmed) process.stdout.write('\nMajor bump cancelled.\n');
  process.exit(confirmed ? 0 : 1);
});
