#!/usr/bin/env node
// Verifica dell'SBOM runtime prima di allegarlo come Release evidence (ADR 0008): niente SBOM
// verificato, niente publish.
//
// Uso: node scripts/sbomVerify.js <sbom>   (il .sha256 sta accanto: <sbom>.sha256)
// Controlla, in ordine: SBOM presente e non vuoto; .sha256 presente e corrispondente; bomFormat
// CycloneDX; metadata.component con nome e versione del package.json della directory corrente.
// Exit code: 0 con il percorso dell'SBOM su stdout, 1 con il motivo su stderr.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import process from 'node:process';

// Esce con exit code 1 stampando il motivo su stderr.
const fail = (reason) => {
  console.error(`SBOM verification failed: ${reason}`);
  process.exit(1);
};

const [sbomPath] = process.argv.slice(2);
if (!sbomPath) fail('missing SBOM path (usage: sbom:verify <sbom>)');

if (!existsSync(sbomPath)) fail(`${sbomPath} not found`);
const content = readFileSync(sbomPath);
if (content.length === 0) fail(`${sbomPath} is empty`);

const checksumPath = `${sbomPath}.sha256`;
if (!existsSync(checksumPath)) fail(`${checksumPath} not found`);
// Formato di `sha256sum`: "<hash>  <file>"; conta solo l'hash.
const expected = readFileSync(checksumPath, 'utf8').trim().split(/\s+/)[0].toLowerCase();
const actual = createHash('sha256').update(content).digest('hex');
if (expected !== actual) fail(`checksum mismatch: ${checksumPath} says ${expected || '(empty)'}, ${sbomPath} is ${actual}`);

let sbom;
try {
  sbom = JSON.parse(content.toString('utf8'));
} catch (error) {
  fail(`${sbomPath} is not valid JSON (${error.message})`);
}
if (sbom.bomFormat !== 'CycloneDX') fail(`bomFormat is ${JSON.stringify(sbom.bomFormat)}, expected "CycloneDX"`);

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const component = sbom.metadata?.component ?? {};
if (component.name !== pkg.name) {
  fail(`metadata.component.name is ${JSON.stringify(component.name)}, expected "${pkg.name}"`);
}
if (component.version !== pkg.version) {
  fail(`metadata.component.version is ${JSON.stringify(component.version)}, expected "${pkg.version}"`);
}

console.log(sbomPath);
