// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { SCRIPT_TIMEOUTS } from './scriptTestTimeouts.js';

// readmeMetrics.js lancia npm due volte: sotto il carico della coverage supera i 5 s di default (#365).
vi.setConfig(SCRIPT_TIMEOUTS);

const SCRIPT = fileURLToPath(new URL('./readmeMetrics.js', import.meta.url));
const DOCS = ['README.md', 'DOCUMENTATION_IT.md', 'DOCUMENTATION_ES.md'];

// Repository finto: gli script npm che il comando lancia scrivono report noti al posto di misurare davvero.
const FAKE_SUITE = `
import { mkdirSync, writeFileSync } from 'node:fs';
const junit = process.argv.find((arg) => arg.startsWith('--outputFile.junit=')).split('=')[1];
const metric = (total) => ({ total, covered: total, skipped: 0, pct: 100 });
mkdirSync('reports', { recursive: true });
mkdirSync('coverage', { recursive: true });
writeFileSync(junit, '<testsuites>' + '<testcase classname="a" name="ok"></testcase>'.repeat(1234) + '</testsuites>');
writeFileSync('coverage/coverage-summary.json', JSON.stringify({
  total: { statements: metric(1892), branches: metric(1132), functions: metric(477), lines: metric(1660) },
}));
`;
const FAKE_SIZE = `
import { writeFileSync } from 'node:fs';
const report = process.argv[process.argv.indexOf('--report') + 1];
writeFileSync(report, JSON.stringify({ initialChunk: 179319, css: 72973, onDemand: 138857 }));
`;
const FAILING = 'process.exit(1);';

const doc = (label) => `# Title

> ${label}: 0.0.1 | MIT

Before.

<!-- quality-metrics:start -->
old
<!-- quality-metrics:end -->

After, still on 0.0.1.
`;

let dir;
const read = (name) => readFileSync(join(dir, name), 'utf8');
const write = (name, text) => writeFileSync(join(dir, name), text);
const readDocs = () => DOCS.map(read);

const run = (...args) => {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' });
  return { status: result.status, output: result.stdout + result.stderr };
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'readme-metrics-'));
  write('package.json', JSON.stringify({
    type: 'module',
    scripts: { 'test:coverage': 'node fakeSuite.js', 'size-check': 'node fakeSize.js' },
  }));
  write('fakeSuite.js', FAKE_SUITE);
  write('fakeSize.js', FAKE_SIZE);
  write('README.md', doc('Version'));
  write('DOCUMENTATION_IT.md', doc('Versione'));
  write('DOCUMENTATION_ES.md', doc('Versión'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('readme metrics CLI', () => {
  it('writes the measured metrics and the version in the English README, leaving the rest as it was', () => {
    const { status, output } = run('1.2.3');

    expect(status, output).toBe(0);
    expect(read('README.md')).toBe(`# Title

> Version: 1.2.3 | MIT

Before.

<!-- quality-metrics:start -->
Measured on version 1.2.3.

| Metric | Result |
|---|---|
| Statement coverage | 100% (1892/1892) |
| Branch coverage | 100% (1132/1132) |
| Function coverage | 100% (477/477) |
| Line coverage | 100% (1660/1660) |
| Tests | 1,234 passed, 0 failed, 0 skipped |
| Initial JavaScript | 179.3 kB minified, before gzip (plus 138.9 kB loaded on demand) |
| CSS | 73.0 kB minified, before gzip |
| Provenance | Published with [npm provenance](https://docs.npmjs.com/viewing-package-provenance) |
<!-- quality-metrics:end -->

After, still on 0.0.1.
`);
  });

  it('writes the Italian and Spanish docs in their language and number format', () => {
    expect(run('1.2.3').status).toBe(0);

    const italian = read('DOCUMENTATION_IT.md');
    expect(italian).toContain('> Versione: 1.2.3 | MIT');
    expect(italian).toContain('Misurate sulla versione 1.2.3.');
    expect(italian).toContain('| Coverage degli statement | 100% (1892/1892) |');
    expect(italian).toContain('| Test | 1234 passati, 0 falliti, 0 saltati |');
    expect(italian).toContain('| JavaScript iniziale | 179,3 kB minificato, prima di gzip (più 138,9 kB caricati on demand) |');

    const spanish = read('DOCUMENTATION_ES.md');
    expect(spanish).toContain('> Versión: 1.2.3 | MIT');
    expect(spanish).toContain('Medidas en la versión 1.2.3.');
    expect(spanish).toContain('| Coverage de statements | 100% (1892/1892) |');
    expect(spanish).toContain('| Tests | 1234 superados, 0 fallidos, 0 omitidos |');
    expect(spanish).toContain('| CSS | 73,0 kB minificado, antes de gzip |');
  });

  it.each([
    ['the tests or the coverage thresholds fail', () => write('fakeSuite.js', FAILING), 'test:coverage'],
    ['the size check fails', () => write('fakeSize.js', FAILING), 'size-check'],
    ['a file has no metrics region', () => write('DOCUMENTATION_ES.md', '> Versión: 0.0.1 | MIT\n'), 'DOCUMENTATION_ES.md'],
    [
      'a file has no version line',
      () => write('DOCUMENTATION_IT.md', doc('Versione').replace('> Versione', 'Versione')),
      'DOCUMENTATION_IT.md',
    ],
  ])('changes no file when %s', (_case, breakIt, reason) => {
    breakIt();
    const before = readDocs();
    const { status, output } = run('1.2.3');

    expect(status).toBe(1);
    expect(output).toMatch(new RegExp(`readme-metrics: .*${reason}`));
    expect(readDocs()).toEqual(before);
  });

  it.each([[[]], [['v1.2.3']], [['1.2']], [['1.2.3', '1.2.4']]])('rejects the version arguments %j, changing no file', (args) => {
    const before = readDocs();
    const { status, output } = run(...args);

    expect(status).toBe(1);
    expect(output).toContain('Usage: npm run readme-metrics -- X.Y.Z');
    expect(readDocs()).toEqual(before);
  });
});

describe('readme metrics --check', () => {
  // Come allo step 7 del version bump: i due file arrivano dalla Release in bozza, non dalla misura locale.
  const check = (version = '1.2.3', ...args) =>
    run('--check', version, '--junit', 'release-junit.xml', '--coverage', 'release-coverage.json', ...args);

  beforeEach(() => {
    expect(run('1.2.3').status).toBe(0);
    copyFileSync(join(dir, 'reports/junit.xml'), join(dir, 'release-junit.xml'));
    copyFileSync(join(dir, 'coverage/coverage-summary.json'), join(dir, 'release-coverage.json'));
    // Il confronto non deve misurare niente.
    write('fakeSuite.js', FAILING);
    write('fakeSize.js', FAILING);
  });

  it('passes when the three files match the release evidence, changing no file', () => {
    const before = readDocs();
    const { status, output } = check();

    expect(status, output).toBe(0);
    expect(output).toContain('match');
    expect(readDocs()).toEqual(before);
  });

  it('fails on a different number of tests, naming the file and the expected row', () => {
    write('release-junit.xml', '<testsuites><testcase classname="a" name="ok"/></testsuites>');
    const { status, output } = check();

    expect(status).toBe(1);
    expect(output).toContain('README.md: expected "| Tests | 1 passed, 0 failed, 0 skipped |"');
  });

  it('fails on a different coverage', () => {
    write('release-coverage.json', read('release-coverage.json').replaceAll('1892', '1893'));
    const { status, output } = check();

    expect(status).toBe(1);
    expect(output).toContain('README.md: expected "| Statement coverage | 100% (1893/1893) |"');
  });

  it('fails when only one translation is out of date', () => {
    write('DOCUMENTATION_ES.md', read('DOCUMENTATION_ES.md').replace('1234 superados', '1200 superados'));
    const { status, output } = check();

    expect(status).toBe(1);
    expect(output).toContain('DOCUMENTATION_ES.md: expected');
    expect(output).not.toContain('README.md: expected');
  });

  it('fails when the files carry another version', () => {
    const { status, output } = check('1.2.4');

    expect(status).toBe(1);
    expect(output).toContain('README.md: expected "> Version: 1.2.4"');
    expect(output).toContain('README.md: expected "Measured on version 1.2.4."');
  });

  // Senza `--` npm tiene per sé --check e lo passa solo come variabile d'ambiente: il comando riscriverebbe i file.
  it('stops, changing no file, when npm swallowed --check', () => {
    write('fakeSuite.js', FAKE_SUITE);
    write('fakeSize.js', FAKE_SIZE);
    const before = readDocs();
    const env = { ...process.env, npm_config_check: 'true' };
    const { status, stderr } = spawnSync(process.execPath, [SCRIPT, '1.2.4'], { cwd: dir, encoding: 'utf8', env });

    expect(status).toBe(1);
    expect(stderr).toContain('put "--" before --check');
    expect(readDocs()).toEqual(before);
  });

  it('asks for the two release files', () => {
    const { status, output } = run('--check', '1.2.3');

    expect(status).toBe(1);
    expect(output).toContain('--check needs --junit and --coverage');
  });
});

it('can update the three real docs of the repository', () => {
  DOCS.forEach((name) => copyFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), join(dir, name)));
  const { status, output } = run('99.0.0');

  expect(status, output).toBe(0);
  readDocs().forEach((text) => expect(text.match(/99\.0\.0/g)).toHaveLength(2));
});
