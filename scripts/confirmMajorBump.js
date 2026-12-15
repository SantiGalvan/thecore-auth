#!/usr/bin/env node
// Chiede conferma prima di un bump major (ADR 0009, #380): `npm run increment-version:major` lancia
// `npm version major` solo se questa CLI esce con 0, cioè solo se si risponde `y`. Un no, una riga vuota,
// stdin chiuso o qualunque altra risposta escono con 1 e fermano la catena `&&`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';

// npm lancia gli script dalla root del pacchetto, quindi il package.json da leggere è quello della cwd.
const { version } = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
const major = Number.parseInt(version, 10);
const next = `${major + 1}.0.0`;

const rl = createInterface({ input: process.stdin, output: process.stdout });
let confirmed = false;

rl.question(`Major bump: ${version} → ${next}. Removals reach every host app. Continue? (y/n) `, (answer) => {
  confirmed = answer.trim().toLowerCase() === 'y';
  rl.close();
});

// 'close' arriva anche se stdin si chiude senza una risposta: in quel caso confirmed resta false.
rl.on('close', () => {
  if (!confirmed) process.stdout.write('\nMajor bump cancelled.\n');
  process.exit(confirmed ? 0 : 1);
});
