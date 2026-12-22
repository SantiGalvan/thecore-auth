#!/usr/bin/env node
// Metriche di qualità del README (#494): misura test, coverage e peso in locale e li scrive, con il numero
// di versione, in README.md, DOCUMENTATION_IT.md e DOCUMENTATION_ES.md.
//
// Uso: npm run readme-metrics -- X.Y.Z
//      npm run readme-metrics -- --check X.Y.Z --junit <path> --coverage <path>
// Con --check non misura e non scrive: confronta versione, test e coverage dei tre file con i report della
// Release. Il peso resta fuori, perché non è tra i file della Release.
// La versione si passa a mano: al version bump package.json ha ancora quella vecchia.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { parseJunit } from './junitReport.js';

const JUNIT = 'reports/junit.xml';
const COVERAGE = 'coverage/coverage-summary.json';
const SIZE = 'reports/size.json';

const USAGE = `Usage: npm run readme-metrics -- X.Y.Z
       npm run readme-metrics -- --check X.Y.Z --junit <path> --coverage <path>`;
const PROVENANCE_URL = 'https://docs.npmjs.com/viewing-package-provenance';

const DOCS = [
  {
    path: 'README.md',
    versionLabel: 'Version',
    locale: 'en-US',
    text: {
      measured: (version) => `Measured on version ${version}.`,
      header: ['Metric', 'Result'],
      statements: 'Statement coverage',
      branches: 'Branch coverage',
      functions: 'Function coverage',
      lines: 'Line coverage',
      tests: ['Tests', (passed, failed, skipped) => `${passed} passed, ${failed} failed, ${skipped} skipped`],
      initialChunk: ['Initial JavaScript', (size, onDemand) => `${size} minified, before gzip (plus ${onDemand} loaded on demand)`],
      css: ['CSS', (size) => `${size} minified, before gzip`],
      provenance: ['Provenance', `Published with [npm provenance](${PROVENANCE_URL})`],
    },
  },
  {
    path: 'DOCUMENTATION_IT.md',
    versionLabel: 'Versione',
    locale: 'it-IT',
    text: {
      measured: (version) => `Misurate sulla versione ${version}.`,
      header: ['Metrica', 'Risultato'],
      statements: 'Coverage degli statement',
      branches: 'Coverage dei branch',
      functions: 'Coverage delle funzioni',
      lines: 'Coverage delle righe',
      tests: ['Test', (passed, failed, skipped) => `${passed} passati, ${failed} falliti, ${skipped} saltati`],
      initialChunk: [
        'JavaScript iniziale',
        (size, onDemand) => `${size} minificato, prima di gzip (più ${onDemand} caricati on demand)`,
      ],
      css: ['CSS', (size) => `${size} minificato, prima di gzip`],
      provenance: ['Provenance', `Pubblicato con la [provenance npm](${PROVENANCE_URL})`],
    },
  },
  {
    path: 'DOCUMENTATION_ES.md',
    versionLabel: 'Versión',
    locale: 'es-ES',
    text: {
      measured: (version) => `Medidas en la versión ${version}.`,
      header: ['Métrica', 'Resultado'],
      statements: 'Coverage de statements',
      branches: 'Coverage de branches',
      functions: 'Coverage de funciones',
      lines: 'Coverage de líneas',
      tests: ['Tests', (passed, failed, skipped) => `${passed} superados, ${failed} fallidos, ${skipped} omitidos`],
      initialChunk: [
        'JavaScript inicial',
        (size, onDemand) => `${size} minificado, antes de gzip (más ${onDemand} cargados bajo demanda)`,
      ],
      css: ['CSS', (size) => `${size} minificado, antes de gzip`],
      provenance: ['Provenance', `Publicado con [provenance de npm](${PROVENANCE_URL})`],
    },
  },
];

const REGION = /(<!-- quality-metrics:start -->\n)[\s\S]*?(<!-- quality-metrics:end -->)/;

const versionLine = ({ versionLabel }) => new RegExp(`^(> ${versionLabel}: )(\\S+)`, 'm');

const npmRun = (...args) => {
  const { status } = spawnSync('npm', ['run', ...args], { stdio: 'inherit' });
  if (status !== 0) throw new Error(`"npm run ${args[0]}" failed: no file was changed`);
};

const readReports = (junit, coverage) => ({
  tests: parseJunit(readFileSync(junit, 'utf8')).counts,
  coverage: JSON.parse(readFileSync(coverage, 'utf8')).total,
});

const measure = () => {
  mkdirSync('reports', { recursive: true });
  npmRun('test:coverage', '--', '--reporter=default', '--reporter=junit', `--outputFile.junit=${JUNIT}`);
  npmRun('size-check', '--', '--report', SIZE);
  return { ...readReports(JUNIT, COVERAGE), size: JSON.parse(readFileSync(SIZE, 'utf8')) };
};

const row = (label, value) => `| ${label} | ${value} |`;

const testedRows = ({ text, locale }, { tests, coverage }) => {
  const number = (n) => n.toLocaleString(locale);
  const [testsLabel, testsValue] = text.tests;
  return [
    ...['statements', 'branches', 'functions', 'lines'].map((key) => {
      const { pct, covered, total } = coverage[key];
      return row(text[key], `${number(pct)}% (${covered}/${total})`);
    }),
    row(testsLabel, testsValue(number(tests.passed), number(tests.failed), number(tests.skipped))),
  ];
};

const sizeRows = ({ text, locale }, { initialChunk, css, onDemand }) => {
  const kB = (bytes) =>
    `${(bytes / 1000).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kB`;
  return [
    row(text.initialChunk[0], text.initialChunk[1](kB(initialChunk), kB(onDemand))),
    row(text.css[0], text.css[1](kB(css))),
  ];
};

const render = (doc, version, metrics) =>
  [
    doc.text.measured(version),
    '',
    row(...doc.text.header),
    '|---|---|',
    ...testedRows(doc, metrics),
    ...sizeRows(doc, metrics.size),
    row(...doc.text.provenance),
    '',
  ].join('\n');

// Legge i tre file e controlla che ognuno abbia la riga di versione e la regione delle metriche.
const readDocs = () =>
  DOCS.map((doc) => {
    const content = readFileSync(doc.path, 'utf8');
    if (!versionLine(doc).test(content)) throw new Error(`${doc.path} has no "> ${doc.versionLabel}: X.Y.Z" line`);
    if (!REGION.test(content)) throw new Error(`${doc.path} has no <!-- quality-metrics:start/end --> region`);
    return { ...doc, content };
  });

const update = (version) => {
  // Prima i controlli e le misure, poi le scritture: un errore lascia i tre file com'erano.
  const docs = readDocs();
  const metrics = measure();
  const updated = docs.map((doc) => ({
    path: doc.path,
    content: doc.content
      .replace(versionLine(doc), (_, label) => `${label}${version}`)
      .replace(REGION, (_, start, end) => `${start}${render(doc, version, metrics)}${end}`),
  }));
  updated.forEach(({ path, content }) => writeFileSync(path, content));
  console.log(`Wrote the metrics of ${version} in ${updated.map(({ path }) => path).join(', ')}`);
};

const check = (version, { junit, coverage }) => {
  if (!junit || !coverage) throw new Error(`--check needs --junit and --coverage\n${USAGE}`);
  const reports = readReports(junit, coverage);
  const mismatches = readDocs().flatMap((doc) => {
    const [, label, writtenVersion] = doc.content.match(versionLine(doc));
    const region = doc.content.match(REGION)[0].split('\n');
    const missing = [doc.text.measured(version), ...testedRows(doc, reports)].filter((line) => !region.includes(line));
    if (writtenVersion !== version) missing.unshift(`${label}${version}`);
    return missing.map((line) => `  ${doc.path}: expected "${line}"`);
  });
  if (mismatches.length > 0) throw new Error(['the docs differ from the release evidence:', ...mismatches].join('\n'));
  console.log(`Version, tests and coverage of ${version} match the release evidence in ${DOCS.map(({ path }) => path).join(', ')}`);
};

const main = () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { check: { type: 'boolean' }, junit: { type: 'string' }, coverage: { type: 'string' } },
  });
  const [version] = positionals;
  if (positionals.length !== 1 || !/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`expected one version\n${USAGE}`);
  // Senza `--` npm consuma --check: meglio fermarsi che riscrivere i file al posto di confrontarli.
  if (!values.check && process.env.npm_config_check) throw new Error(`put "--" before --check\n${USAGE}`);
  if (values.check) check(version, values);
  else update(version);
};

try {
  main();
} catch (error) {
  console.error(`readme-metrics: ${error.message}`);
  process.exit(1);
}
