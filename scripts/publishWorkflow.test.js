// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { readWorkflowSteps } from './workflowSteps.js';

const { workflow, stepIndex, step } = readWorkflowSteps('publish.yml');

const SBOM = 'npm run --silent sbom:runtime';
const VERIFY = 'npm run --silent sbom:verify';
const LINT = 'npm run lint';
const TESTS = 'npm run test:coverage';

describe('publish workflow of thecore-auth', () => {
  it('grants the permissions for provenance and the GitHub Release', () => {
    expect(workflow).toMatch(/^permissions:\n(?: {2}.+\n)*? {2}id-token: write$/m);
    expect(workflow).toMatch(/^permissions:\n(?: {2}.+\n)*? {2}contents: write$/m);
  });

  it.each(['npm run --silent audit:runtime', 'npm run --silent licence-check'])(
    'runs "%s" after install and before lint, tests, build and publish',
    (gate) => {
      const index = stepIndex(gate);
      expect(index).toBeGreaterThan(stepIndex('npm install'));
      expect(index).toBeLessThan(stepIndex(LINT));
      expect(index).toBeLessThan(stepIndex(TESTS));
      expect(index).toBeLessThan(stepIndex('npm run build'));
      expect(index).toBeLessThan(stepIndex('npm publish'));
    },
  );

  it.each([SBOM, VERIFY, 'audit:runtime', 'licence-check', LINT, TESTS])('lets a failing "%s" stop the workflow', (gate) => {
    // Un gate che non blocca lascerebbe arrivare su npm una versione non verificata, vulnerabile,
    // con licenze vietate o con test e lint rossi.
    expect(step(gate)).not.toMatch(/\|\|\s*true|set \+e/);
  });

  it('never lets a failing step continue or a later step run anyway', () => {
    // continue-on-error (step o job) o un `if:` (always(), failure()…) farebbero arrivare al publish
    // anche dopo un gate rosso.
    expect(workflow).not.toMatch(/continue-on-error/);
    // Anche `- if:` in testa allo step, la forma flow `{ name: x, if: … }` e la chiave tra virgolette.
    expect(workflow).not.toMatch(/(?:^\s*(?:-\s+)?|[{,]\s*)["']?if["']?\s*:/m);
  });

  it('runs the linter, then the tests with coverage, before the build', () => {
    // Il publish giudica quello che giudica una PR: lint e soglie di coverage (ADR 0002, ADR 0008).
    expect(stepIndex(LINT)).toBeLessThan(stepIndex(TESTS));
    expect(stepIndex(TESTS)).toBeLessThan(stepIndex('npm run build'));
    expect(stepIndex('npm run build')).toBeLessThan(stepIndex('npm publish'));
  });

  it('adds the JUnit reporter on the command line of the coverage step', () => {
    expect(step(TESTS)).toMatch(
      /run: npm run test:coverage -- --reporter=default --reporter=junit --outputFile\.junit=reports\/junit\.xml$/m,
    );
  });

  it('writes the runtime SBOM with its versioned name and a sha256sum .sha256 after install', () => {
    const sbom = step(SBOM);
    expect(sbom).toMatch(/VERSION=\$\(node -p "require\('\.\/package\.json'\)\.version"\)/);
    expect(sbom).toMatch(/SBOM="thecore-auth-\$VERSION\.cdx\.json"/);
    expect(sbom).toMatch(/npm run --silent sbom:runtime -- --out "\$SBOM"/);
    expect(sbom).toMatch(/sha256sum "\$SBOM" > "\$SBOM\.sha256"/);
    expect(stepIndex(SBOM)).toBeGreaterThan(stepIndex('npm install'));
  });

  it('verifies the SBOM before the audit, the licence check and the publish', () => {
    // Niente SBOM verificato, niente publish (ADR 0008).
    const index = stepIndex(VERIFY);
    expect(step(VERIFY)).toMatch(/npm run --silent sbom:verify -- "\$SBOM"/);
    expect(index).toBeGreaterThan(stepIndex(SBOM));
    expect(index).toBeLessThan(stepIndex('audit:runtime'));
    expect(index).toBeLessThan(stepIndex('licence-check'));
    expect(index).toBeLessThan(stepIndex('npm publish'));
  });

  it.each(['audit:runtime', 'licence-check'])('runs "%s" on the same versioned SBOM attached to the Release', (gate) => {
    expect(step(gate)).toMatch(/-- --sbom "\$SBOM"/);
  });

  it('blocks on the audit with the VEX file of the repository (ADR 0011)', () => {
    expect(step('audit:runtime')).toMatch(/npm run --silent audit:runtime -- --sbom "\$SBOM" --vex vex\.cdx\.json$/m);
  });

  it('creates the GitHub Release after publishing', () => {
    expect(stepIndex('gh release create')).toBeGreaterThan(stepIndex('npm publish'));
  });
});

describe('publish workflow steps run in a shell', () => {
  const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  let dir;

  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  // Esegue lo script `run` dello step che contiene `command`, in una directory temporanea con
  // package.json e i file `files`, e con `npm` e `gh` finti nel PATH. Ogni chiamata finisce in
  // calls.log; `npm view` risponde con `published` (stringa vuota ed exit 1 = E404).
  const runStep = (command, { published = '', files = {}, env = {} } = {}) => {
    dir = mkdtempSync(join(tmpdir(), 'publish-step-'));
    const bin = join(dir, '.bin');
    const log = join(bin, 'calls.log');
    mkdirSync(bin);
    const fake = (name, body = '') => {
      writeFileSync(join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n${body}`);
      chmodSync(join(bin, name), 0o755);
    };
    fake('npm', `if [ "$1" = view ]; then\n  [ -n "${published}" ] || exit 1\n  echo "${published}"\nfi\n`);
    fake('gh');
    for (const [path, content] of Object.entries({ 'package.json': JSON.stringify({ version: VERSION }), ...files })) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
    // Il blocco `run: |` finisce alla prima riga non vuota indentata meno del suo contenuto (es.
    // `env:`); le righe vuote ne fanno parte.
    const block = step(command).match(/run: \|\n((?:(?: {10}.*)?\n)+)/);
    if (!block) throw new Error(`the step running "${command}" has no multiline run: block`);
    const script = block[1].replace(/^ {10}/gm, '');
    // Stessa shell di GitHub Actions per `run`: bash -eo pipefail.
    const result = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script], {
      cwd: dir,
      env: { ...process.env, ...env, PATH: `${bin}:${process.env.PATH}` },
      encoding: 'utf8',
    });
    const calls = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [];
    const read = (path) => (existsSync(join(dir, path)) ? readFileSync(join(dir, path), 'utf8') : undefined);
    return { status: result.status, stderr: result.stderr, calls, read };
  };

  it('publishes with provenance when the version is not on npm yet', () => {
    const { status, calls } = runStep('npm publish');
    expect(status).toBe(0);
    expect(calls).toEqual([`npm view thecore-auth@${VERSION} version`, 'npm publish --access public --provenance']);
  });

  it('skips npm publish when the version is already on npm, so a re-run creates the Release', () => {
    const { status, calls } = runStep('npm publish', { published: VERSION });
    expect(status).toBe(0);
    expect(calls).toEqual([`npm view thecore-auth@${VERSION} version`]);
  });

  it('creates the GitHub Release vX.Y.Z with the five versioned release-evidence assets', () => {
    // ADR 0008: SBOM, .sha256, JUnit e coverage summary della run che pubblica, poi il file VEX
    // (ADR 0011), nominati thecore-auth-X.Y.Z… così un file scaricato dice di che versione è.
    const sbom = `thecore-auth-${VERSION}.cdx.json`;
    const { status, stderr, calls, read } = runStep('gh release create', {
      files: {
        [sbom]: 'sbom',
        [`${sbom}.sha256`]: 'checksum',
        'reports/junit.xml': 'junit',
        'coverage/coverage-summary.json': 'coverage',
        'vex.cdx.json': 'vex',
      },
      env: { SBOM: sbom, GITHUB_SHA: 'abc123' },
    });
    expect(stderr).toBe('');
    expect(status).toBe(0);
    expect(calls).toEqual([
      `gh release create v${VERSION} thecore-auth-${VERSION}.cdx.json thecore-auth-${VERSION}.cdx.json.sha256 ` +
        `thecore-auth-${VERSION}-junit.xml thecore-auth-${VERSION}-coverage-summary.json ` +
        `thecore-auth-${VERSION}.vex.cdx.json ` +
        `--target abc123 --title v${VERSION} --generate-notes`,
    ]);
    expect(read(`thecore-auth-${VERSION}.cdx.json`)).toBe('sbom');
    expect(read(`thecore-auth-${VERSION}.cdx.json.sha256`)).toBe('checksum');
    expect(read(`thecore-auth-${VERSION}-junit.xml`)).toBe('junit');
    expect(read(`thecore-auth-${VERSION}-coverage-summary.json`)).toBe('coverage');
    expect(read(`thecore-auth-${VERSION}.vex.cdx.json`)).toBe('vex');
  });
});
