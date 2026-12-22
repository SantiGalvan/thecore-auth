// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { readWorkflowSteps } from './workflowSteps.js';

const { workflow, steps, stepIndex, step } = readWorkflowSteps('publish.yml');

const INSTALL = 'npm ci';
const SBOM = 'npm run --silent sbom:runtime';
const VERIFY = 'npm run --silent sbom:verify';
const LINT = 'npm run lint';
const TESTS = 'npm run test:coverage';

describe('publish workflow of thecore-auth', () => {
  it('grants the permissions for provenance and the GitHub Release', () => {
    expect(workflow).toMatch(/^permissions:\n(?: {2}.+\n)*? {2}id-token: write$/m);
    expect(workflow).toMatch(/^permissions:\n(?: {2}.+\n)*? {2}contents: write$/m);
  });

  it('installs exactly the lockfile, never re-resolving the versions', () => {
    // `npm install` può cambiare le versioni risolte: si pubblicherebbe altro da ciò che è testato (ADR 0008).
    expect(step(INSTALL)).toMatch(/run: npm ci$/m);
    // `steps` è senza commenti e comprende anche i blocchi `run: |` multilinea.
    expect(steps.join('')).not.toMatch(/npm (?:install|i)\b/);
  });

  it.each(['npm run --silent audit:runtime', 'npm run --silent licence-check'])(
    'runs "%s" after install and before lint, tests, build and publish',
    (gate) => {
      const index = stepIndex(gate);
      expect(index).toBeGreaterThan(stepIndex(INSTALL));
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
    expect(stepIndex(SBOM)).toBeGreaterThan(stepIndex(INSTALL));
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
    expect(step('audit:runtime')).toMatch(/npm run --silent audit:runtime -- --sbom "\$SBOM" --vex vex\.cdx\.json /);
  });

  it.each([
    ['audit:runtime', 'AUDIT'],
    ['licence-check', 'LICENCES'],
  ])('makes "%s" write the JSON report attached to the Release (#479)', (gate, variable) => {
    expect(step(gate)).toMatch(new RegExp(`run: npm run --silent ${gate} -- .*--report "\\$${variable}"$`, 'm'));
  });

  it('creates the GitHub Release after publishing', () => {
    expect(stepIndex('gh release create')).toBeGreaterThan(stepIndex('npm publish'));
  });
});

describe('publish workflow steps run in a shell', () => {
  const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  const AUDIT = `thecore-auth-${VERSION}-audit.json`;
  const LICENCES = `thecore-auth-${VERSION}-licences.json`;
  let dir;

  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  // Esegue lo script `run` dello step che contiene `command`, in una directory temporanea con
  // package.json e i file `files`, e con `npm` e `gh` finti nel PATH. Ogni chiamata finisce in
  // calls.log; `npm view` risponde con `published` (stringa vuota ed exit 1 = E404) e
  // `gh release view` stampa il JSON di `release` ed esce 0 solo se `release` c'è (la Release
  // vX.Y.Z esiste). GITHUB_ENV punta a github.env, letto con `read('github.env')`.
  const runStep = (command, { published = '', release, files = {}, env = {} } = {}) => {
    dir = mkdtempSync(join(tmpdir(), 'publish-step-'));
    const bin = join(dir, '.bin');
    const log = join(bin, 'calls.log');
    mkdirSync(bin);
    const fake = (name, body = '') => {
      writeFileSync(join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n${body}`);
      chmodSync(join(bin, name), 0o755);
    };
    fake('npm', `if [ "$1" = view ]; then\n  [ -n "${published}" ] || exit 1\n  echo "${published}"\nfi\n`);
    const view = release ? `cat <<'JSON'\n${JSON.stringify(release)}\nJSON\n  exit 0` : 'exit 1';
    fake('gh', `if [ "$1 $2" = "release view" ]; then\n  ${view}\nfi\n`);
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
      env: { ...process.env, GITHUB_ENV: join(dir, 'github.env'), ...env, PATH: `${bin}:${process.env.PATH}` },
      encoding: 'utf8',
    });
    const calls = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [];
    const read = (path) => (existsSync(join(dir, path)) ? readFileSync(join(dir, path), 'utf8') : undefined);
    return { status: result.status, stdout: result.stdout, stderr: result.stderr, calls, read };
  };

  // I file della Release evidence che gli step precedenti lasciano su disco prima dello step Release.
  const evidenceFiles = (sbom) => ({
    [sbom]: 'sbom',
    [`${sbom}.sha256`]: 'checksum',
    'reports/junit.xml': 'junit',
    'coverage/coverage-summary.json': 'coverage',
    'vex.cdx.json': 'vex',
    [AUDIT]: 'audit',
    [LICENCES]: 'licences',
  });

  // I nomi dei sette asset della Release evidence di vX.Y.Z (ADR 0008).
  const evidenceNames = [
    `thecore-auth-${VERSION}.cdx.json`,
    `thecore-auth-${VERSION}.cdx.json.sha256`,
    `thecore-auth-${VERSION}-junit.xml`,
    `thecore-auth-${VERSION}-coverage-summary.json`,
    `thecore-auth-${VERSION}.vex.cdx.json`,
    AUDIT,
    LICENCES,
  ];

  // La Release vX.Y.Z come la descrive `gh release view --json isDraft,assets`: di default pubblicata
  // e con la Release evidence completa; `assets` e `isDraft` costruiscono i casi parziali (#434).
  const releaseWith = ({ isDraft = false, assets = evidenceNames.map((name) => ({ name, state: 'uploaded' })) } = {}) => ({
    isDraft,
    assets,
  });

  const viewCall = `gh release view v${VERSION} --json isDraft,assets`;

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

  it('tells the Release step that the version was already on npm before this run (#432)', () => {
    // Lo step della Release distingue così un push senza Version bump da una versione appena
    // pubblicata da questa run.
    const { read } = runStep('npm publish', { published: VERSION });
    expect(read('github.env')).toBe('ALREADY_ON_NPM=true\n');
  });

  it('leaves ALREADY_ON_NPM unset when this run publishes the version (#432)', () => {
    const { read } = runStep('npm publish');
    expect(read('github.env')).toBeUndefined();
  });

  it('does nothing when the version was already on npm and Release vX.Y.Z exists (#432)', () => {
    // Un push su main che tocca package.json senza Version bump: niente da rilasciare, run verde.
    // Senza i file della Release evidence: lo step deve uscire prima di copiarli.
    const { status, stdout, calls } = runStep('gh release create', {
      release: releaseWith(),
      env: { ALREADY_ON_NPM: 'true', SBOM: `thecore-auth-${VERSION}.cdx.json`, AUDIT, LICENCES, GITHUB_SHA: 'abc123' },
    });
    expect(status).toBe(0);
    expect(calls).toEqual([viewCall]);
    expect(stdout).toContain(`v${VERSION} already exists`);
  });

  it('fails when Release vX.Y.Z exists but this run has just published the version (#432)', () => {
    // Quella Release non contiene la Release evidence della run che ha pubblicato (ADR 0008): lo
    // stato incoerente va segnalato, non nascosto da una run verde.
    const { status, stderr, calls } = runStep('gh release create', {
      release: releaseWith(),
      env: { SBOM: `thecore-auth-${VERSION}.cdx.json`, AUDIT, LICENCES, GITHUB_SHA: 'abc123' },
    });
    expect(status).not.toBe(0);
    expect(calls).toEqual([viewCall]);
    expect(stderr).toContain(`Release v${VERSION} already exists but this run has just published`);
  });

  it('fails when the version is on npm but Release vX.Y.Z lacks a release-evidence asset (#434)', () => {
    // Un upload fallito lascia una Release con Release evidence parziale: il rilancio non deve
    // nasconderla dietro una run verde, ma dire cosa manca e come rimediare.
    const { status, stderr, calls } = runStep('gh release create', {
      release: releaseWith({ assets: evidenceNames.slice(0, 2).map((name) => ({ name, state: 'uploaded' })) }),
      env: { ALREADY_ON_NPM: 'true', SBOM: `thecore-auth-${VERSION}.cdx.json`, AUDIT, LICENCES, GITHUB_SHA: 'abc123' },
    });
    expect(status).not.toBe(0);
    expect(calls).toEqual([viewCall]);
    expect(stderr).toContain(`Release v${VERSION} has partial release evidence`);
    expect(stderr).toContain(`thecore-auth-${VERSION}-junit.xml`);
    expect(stderr).toContain(`thecore-auth-${VERSION}-coverage-summary.json`);
    expect(stderr).toContain(`thecore-auth-${VERSION}.vex.cdx.json`);
    expect(stderr).not.toContain(`thecore-auth-${VERSION}.cdx.json.sha256`);
    expect(stderr).toContain(`delete Release v${VERSION} (not the tag) and re-run`);
  });

  it('fails when a release-evidence asset of Release vX.Y.Z is not fully uploaded (#434)', () => {
    // Un upload interrotto lascia l'asset nell'elenco con uno stato diverso da `uploaded`.
    const junit = `thecore-auth-${VERSION}-junit.xml`;
    const { status, stderr, calls } = runStep('gh release create', {
      release: releaseWith({ assets: evidenceNames.map((name) => ({ name, state: name === junit ? 'open' : 'uploaded' })) }),
      env: { ALREADY_ON_NPM: 'true', SBOM: `thecore-auth-${VERSION}.cdx.json`, AUDIT, LICENCES, GITHUB_SHA: 'abc123' },
    });
    expect(status).not.toBe(0);
    expect(calls).toEqual([viewCall]);
    expect(stderr).toContain(`Release v${VERSION} has partial release evidence (${junit} not uploaded (state: open))`);
    expect(stderr).toContain(`delete Release v${VERSION} (not the tag) and re-run`);
  });

  it('fails when Release vX.Y.Z is still a draft, even with every release-evidence asset (#434)', () => {
    // gh crea la Release come draft, carica gli asset e solo alla fine la pubblica: un draft è una
    // Release mai completata.
    const { status, stderr, calls } = runStep('gh release create', {
      release: releaseWith({ isDraft: true }),
      env: { ALREADY_ON_NPM: 'true', SBOM: `thecore-auth-${VERSION}.cdx.json`, AUDIT, LICENCES, GITHUB_SHA: 'abc123' },
    });
    expect(status).not.toBe(0);
    expect(calls).toEqual([viewCall]);
    expect(stderr).toContain(`Release v${VERSION} has partial release evidence (draft)`);
    expect(stderr).toContain(`delete Release v${VERSION} (not the tag) and re-run`);
  });

  it('still creates the Release on a re-run after a half-done release (#432)', () => {
    // Versione già su npm ma Release assente: una run precedente ha pubblicato e poi è fallita.
    const sbom = `thecore-auth-${VERSION}.cdx.json`;
    const { status, calls } = runStep('gh release create', {
      files: evidenceFiles(sbom),
      env: { ALREADY_ON_NPM: 'true', SBOM: sbom, AUDIT, LICENCES, GITHUB_SHA: 'abc123' },
    });
    expect(status).toBe(0);
    expect(calls).toHaveLength(2);
    expect(calls[1].startsWith(`gh release create v${VERSION} `)).toBe(true);
  });

  it('creates the GitHub Release vX.Y.Z with the seven versioned release-evidence assets', () => {
    // ADR 0008: SBOM, .sha256, JUnit e coverage summary della run che pubblica, poi il file VEX
    // (ADR 0011) e i report di audit e licence check (#479), nominati thecore-auth-X.Y.Z… così un file scaricato dice di che versione è.
    const sbom = `thecore-auth-${VERSION}.cdx.json`;
    const { status, stderr, calls, read } = runStep('gh release create', {
      files: evidenceFiles(sbom),
      env: { SBOM: sbom, AUDIT, LICENCES, GITHUB_SHA: 'abc123' },
    });
    expect(stderr).toBe('');
    expect(status).toBe(0);
    expect(calls).toEqual([
      viewCall,
      `gh release create v${VERSION} thecore-auth-${VERSION}.cdx.json thecore-auth-${VERSION}.cdx.json.sha256 ` +
        `thecore-auth-${VERSION}-junit.xml thecore-auth-${VERSION}-coverage-summary.json ` +
        `thecore-auth-${VERSION}.vex.cdx.json ${AUDIT} ${LICENCES} ` +
        `--target abc123 --title v${VERSION} --generate-notes`,
    ]);
    expect(read(`thecore-auth-${VERSION}.cdx.json`)).toBe('sbom');
    expect(read(`thecore-auth-${VERSION}.cdx.json.sha256`)).toBe('checksum');
    expect(read(`thecore-auth-${VERSION}-junit.xml`)).toBe('junit');
    expect(read(`thecore-auth-${VERSION}-coverage-summary.json`)).toBe('coverage');
    expect(read(`thecore-auth-${VERSION}.vex.cdx.json`)).toBe('vex');
  });

  it('hands the names of the SBOM and of the two JSON reports to the later steps (#479)', () => {
    const sbom = `thecore-auth-${VERSION}.cdx.json`;
    const { status, read } = runStep(SBOM, { files: { [sbom]: 'sbom' } });
    expect(status).toBe(0);
    expect(read('github.env')).toBe(`SBOM=${sbom}\nAUDIT=${AUDIT}\nLICENCES=${LICENCES}\n`);
  });

  it('does nothing on a public Release with the five assets of the versions up to 0.0.238 (#479)', () => {
    const { status, calls } = runStep('gh release create', {
      release: releaseWith({ assets: evidenceNames.slice(0, 5).map((name) => ({ name, state: 'uploaded' })) }),
      env: { ALREADY_ON_NPM: 'true', SBOM: `thecore-auth-${VERSION}.cdx.json`, AUDIT, LICENCES, GITHUB_SHA: 'abc123' },
    });
    expect(status).toBe(0);
    expect(calls).toEqual([viewCall]);
  });
});
