#!/usr/bin/env node
// Riepilogo Markdown dei test per il job summary di GitHub Actions (ADR 0008): legge il report
// JUnit di vitest e il coverage summary di istanbul e stampa una tabella con test passati, falliti
// e saltati e la coverage di lines, branches, functions, statements, più l'elenco dei test falliti.
//
// Uso: node scripts/testReportSummary.js [--junit <path>] [--coverage <path>]
// Default: reports/junit.xml e coverage/coverage-summary.json.
// Esce sempre con 0: lo step gira anche dopo una run rossa, e un file mancante o illeggibile si
// segnala nel riepilogo invece di far fallire lo step.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    junit: { type: 'string', default: 'reports/junit.xml' },
    coverage: { type: 'string', default: 'coverage/coverage-summary.json' },
  },
});

const NOT_AVAILABLE = 'not available';
const notes = [];

// Legge un file di testo; se manca annota il problema e restituisce null.
const readReport = (path, label) => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    notes.push(`⚠️ ${label} not found: \`${path}\`.`);
    return null;
  }
};

// Entità XML del reporter junit di vitest; &amp; per ultima, così "&amp;lt;" resta "&lt;".
const unescapeXml = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

// Conta i <testcase> uno per uno: la radice <testsuites> di vitest non porta l'attributo skipped.
// Un <failure> o un <error> nel testcase lo segna come fallito, un <skipped/> come saltato.
const parseJunit = (xml) => {
  const counts = { passed: 0, failed: 0, skipped: 0 };
  const failures = [];
  for (const [, attributes, body = ''] of xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
    if (/<(failure|error)\b/.test(body)) {
      counts.failed++;
      const attribute = (name) => unescapeXml(attributes.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? '');
      failures.push(`${attribute('classname')} › ${attribute('name')}`);
    } else if (/<skipped\b/.test(body)) {
      counts.skipped++;
    } else {
      counts.passed++;
    }
  }
  return { counts, failures };
};

const rows = [];

const junit = readReport(values.junit, 'JUnit report');
const tests = junit === null ? null : parseJunit(junit);
for (const [label, key] of [
  ['Tests passed', 'passed'],
  ['Tests failed', 'failed'],
  ['Tests skipped', 'skipped'],
]) {
  rows.push([label, tests ? tests.counts[key] : NOT_AVAILABLE]);
}

const coverageText = readReport(values.coverage, 'Coverage summary');
let total = null;
if (coverageText !== null) {
  try {
    total = JSON.parse(coverageText).total ?? null;
  } catch {
    // Il motivo resta nel riepilogo: un file troncato non deve far fallire lo step.
  }
  if (!total) notes.push(`⚠️ Coverage summary is not a valid json-summary: \`${values.coverage}\`.`);
}
for (const [label, key] of [
  ['Lines', 'lines'],
  ['Branches', 'branches'],
  ['Functions', 'functions'],
  ['Statements', 'statements'],
]) {
  const metric = total?.[key];
  rows.push([label, metric ? `${metric.pct}% (${metric.covered}/${metric.total})` : NOT_AVAILABLE]);
}

const lines = ['## Test report', '', '| Metric | Value |', '| --- | --- |', ...rows.map(([label, value]) => `| ${label} | ${value} |`)];
if (notes.length > 0) lines.push('', ...notes);
if (tests?.failures.length) {
  // Nome in inline code: un `<b>` o un `*` nel titolo del test non diventa markup.
  lines.push('', '### Failing tests', '', ...tests.failures.map((name) => `- \`${name.replace(/`/g, "'")}\``));
}
console.log(lines.join('\n'));
