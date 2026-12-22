#!/usr/bin/env node
// Size check del setup consigliato (#426, ADR 0013): builda la libreria, ne fa il bundle in una host app
// di fixture con rolldown (minificato, React, React DOM e il router esterni) e confronta con il budget
// il chunk iniziale (i chunk dinamici, caricati on demand, non contano) e il CSS della libreria.
//
// Uso: node scripts/sizeCheck.js [--budget <path>] [--fixture <path>] [--report <path>]
// Senza --budget usa size-budget.json nella root del repo; senza --fixture la host app del setup
// consigliato (scripts/fixtures/sizeCheck/recommendedSetup.js).
// Con --report scrive anche le misure in byte come JSON (#494), sia sotto sia oltre budget.
// Exit code: 0 sotto budget, 1 oltre budget, 2 budget non valido, 3 build fallita, 4 report non scrivibile.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { writeReport } from './writeReport.js';

const EXIT_OVER_BUDGET = 1;
const EXIT_INVALID_BUDGET = 2;
const EXIT_BUILD_FAILED = 3;

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_BUDGET = fileURLToPath(new URL('../size-budget.json', import.meta.url));
const DEFAULT_FIXTURE = fileURLToPath(new URL('./fixtures/sizeCheck/recommendedSetup.js', import.meta.url));

// Le peer dependency (React, React DOM, il router) che la host app carica comunque: restano fuori dal
// chunk misurato. Lette da package.json, così una peer nuova non chiede una seconda modifica qui.
const PEERS = Object.keys(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).peerDependencies);
const isPeer = (id) => PEERS.some((peer) => id === peer || id.startsWith(`${peer}/`));

const { values } = parseArgs({
  options: { budget: { type: 'string' }, fixture: { type: 'string' }, report: { type: 'string' } },
});

// Esce con `code` stampando il messaggio su stderr.
const fail = (code, message) => {
  console.error(message);
  process.exit(code);
};

// Il budget è un oggetto con due interi positivi in byte: initialChunk e css.
const BUDGET_KEYS = ['initialChunk', 'css'];
const readBudget = (path) => {
  let budget;
  try {
    budget = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return fail(EXIT_INVALID_BUDGET, `Invalid size budget: cannot read ${path} (${error.message})`);
  }
  const errors = BUDGET_KEYS.filter((key) => !Number.isInteger(budget?.[key]) || budget[key] <= 0).map(
    (key) => `  - "${key}" must be a positive integer (bytes)`,
  );
  if (errors.length > 0) fail(EXIT_INVALID_BUDGET, [`Invalid size budget ${path}:`, ...errors].join('\n'));
  return budget;
};

// Somma in byte del chunk iniziale: i chunk di entry e quelli che importano staticamente, in profondità.
// I chunk raggiunti solo da un import() dinamico restano fuori e sono riportati a parte.
const measureChunks = (output) => {
  const chunks = new Map(output.filter((item) => item.type === 'chunk').map((chunk) => [chunk.fileName, chunk]));
  const initial = new Set();
  const visit = (fileName) => {
    if (initial.has(fileName) || !chunks.has(fileName)) return;
    initial.add(fileName);
    chunks.get(fileName).imports.forEach(visit);
  };
  [...chunks.values()].filter((chunk) => chunk.isEntry).forEach((chunk) => visit(chunk.fileName));
  const size = (chunk) => Buffer.byteLength(chunk.code);
  let initialChunk = 0;
  let onDemand = 0;
  for (const chunk of chunks.values()) {
    if (initial.has(chunk.fileName)) initialChunk += size(chunk);
    else onDemand += size(chunk);
  }
  return { initialChunk, onDemand };
};

// Builda la libreria in `outDir` e ne fa il bundle nella host app `fixture`; restituisce le misure.
const measure = async (outDir, fixture) => {
  const { build } = await import('vite');
  await build({ root: REPO_ROOT, logLevel: 'error', build: { outDir, emptyOutDir: true } });
  const result = await build({
    configFile: false,
    root: REPO_ROOT,
    logLevel: 'error',
    resolve: { alias: { 'thecore-auth': join(outDir, 'thecore-auth.esm.js') } },
    build: {
      write: false,
      minify: true,
      // Il polyfill del modulepreload è codice di Vite, non della libreria.
      modulePreload: { polyfill: false },
      rolldownOptions: { input: fixture, external: isPeer },
    },
  });
  const output = [result].flat().flatMap((bundle) => bundle.output);
  return { ...measureChunks(output), css: statSync(join(outDir, 'thecore-auth.css')).size };
};

const budget = readBudget(values.budget ?? DEFAULT_BUDGET);

// Una size check misura sempre la build di produzione, anche lanciata da un processo di test.
process.env.NODE_ENV = 'production';

// La build va dentro il repo: le dipendenze della libreria si risolvono dal node_modules della root.
const cacheDir = join(REPO_ROOT, 'node_modules', '.cache');
mkdirSync(cacheDir, { recursive: true });
const outDir = mkdtempSync(join(cacheDir, 'size-check-'));
// process.exit non esegue i finally: la build si cancella prima di uscire, anche quando fallisce.
let measured;
let buildError;
try {
  measured = await measure(outDir, values.fixture ?? DEFAULT_FIXTURE);
} catch (error) {
  buildError = error;
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
if (buildError) fail(EXIT_BUILD_FAILED, `Size check could not build: ${buildError.message}`);
writeReport(values.report, measured);

const bytes = (n) => `${n.toLocaleString('en-US')} B`;
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '-' : '±'}${bytes(Math.abs(n))}`;
const rows = [
  ['Initial chunk', measured.initialChunk, budget.initialChunk],
  ['CSS', measured.css, budget.css],
];
const over = rows.filter(([, size, limit]) => size > limit);
const lines = [
  ...rows.map(([label, size, limit]) => `${size > limit ? '✗' : '✓'} ${label}: ${bytes(size)} (budget ${bytes(limit)}, difference ${signed(size - limit)})`),
  `  On-demand chunks (excluded): ${bytes(measured.onDemand)}`,
];

if (over.length === 0) {
  console.log(['Size check passed: the recommended setup is within its budget.', ...lines].join('\n'));
  process.exit(0);
}
fail(
  EXIT_OVER_BUDGET,
  [
    `Size check failed: ${over.map(([label]) => label).join(' and ')} over budget.`,
    ...lines,
    'If the growth is intended, raise the budget in size-budget.json in the same PR (docs/agents/testing.md).',
  ].join('\n'),
);
