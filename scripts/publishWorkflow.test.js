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

  it('drafts the Release after the build, publishes, then makes the Release public (#480)', () => {
    expect(stepIndex('gh release create')).toBeGreaterThan(stepIndex('npm run build'));
    expect(stepIndex('npm publish')).toBeGreaterThan(stepIndex('gh release create'));
    expect(stepIndex('gh release edit')).toBeGreaterThan(stepIndex('npm publish'));
  });

  it('runs every step with pipefail, like the shell of these tests (#480)', () => {
    expect(workflow).toMatch(/^defaults:\n {2}run:\n {4}shell: bash$/m);
  });

  it('never deletes a tag (#480)', () => {
    expect(steps.join('')).not.toMatch(/--cleanup-tag|git push|git tag|gh api/);
  });

  it('queues overlapping runs without cancelling any of them (#480)', () => {
    // Senza `queue: max` GitHub cancella la run in attesa quando ne arriva una terza.
    expect(workflow).toMatch(/^concurrency:\n {2}group: publish\n {2}cancel-in-progress: false\n {2}queue: max$/m);
  });
});

describe('publish workflow steps run in a shell', () => {
  const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  const SBOM_FILE = `thecore-auth-${VERSION}.cdx.json`;
  const AUDIT = `thecore-auth-${VERSION}-audit.json`;
  const LICENCES = `thecore-auth-${VERSION}-licences.json`;
  let dir;

  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  // Esegue in ordine gli step che contengono `commands`, come GitHub Actions: stessa directory, le
  // variabili scritte in GITHUB_ENV passano agli step seguenti e il primo errore ferma la run.
  // `npm` e `gh` nel PATH sono finti: ogni chiamata finisce in calls.log, `npm view` e
  // `gh release view` rispondono con `npmView` e `ghView` ({ status, stdout, stderr }), e ogni altra
  // chiamata che inizia con `failing` esce con 1.
  const runSteps = (commands, { npmView = {}, gitHead = {}, ghView = {}, failing, files = {}, env = {} } = {}) => {
    dir = mkdtempSync(join(tmpdir(), 'publish-step-'));
    const bin = join(dir, '.bin');
    const log = join(bin, 'calls.log');
    mkdirSync(bin);
    const answer = (name, { status = 0, stdout = '', stderr = '' }) => {
      writeFileSync(join(bin, `${name}.out`), stdout);
      writeFileSync(join(bin, `${name}.err`), stderr);
      return `cat "${bin}/${name}.out"; cat "${bin}/${name}.err" >&2; exit ${status}`;
    };
    const fake = (name, views) => {
      const cases = Object.entries(views).map(([pattern, body]) => `  ${pattern}) ${body} ;;\n`);
      if (failing) cases.push(`  "${failing}"*) echo "${failing} failed" >&2; exit 1 ;;\n`);
      writeFileSync(join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\ncase "${name} $*" in\n${cases.join('')}esac\n`);
      chmodSync(join(bin, name), 0o755);
    };
    fake('npm', { '"npm view "*" gitHead"': answer('head', gitHead), '"npm view "*': answer('npm', npmView) });
    fake('gh', { '"gh release view "*': answer('gh', ghView) });
    for (const [path, content] of Object.entries({ 'package.json': JSON.stringify({ version: VERSION }), ...files })) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
    const read = (path) => (existsSync(join(dir, path)) ? readFileSync(join(dir, path), 'utf8') : undefined);
    const githubEnv = () =>
      Object.fromEntries((read('github.env') ?? '').split('\n').filter(Boolean).map((line) => line.split(/=(.*)/s, 2)));
    const outcome = { status: 0, stdout: '', stderr: '' };
    for (const command of commands) {
      // Il blocco `run: |` finisce alla prima riga non vuota indentata meno del suo contenuto (es.
      // `env:`); le righe vuote ne fanno parte.
      const block = step(command).match(/run: \|\n((?:(?: {10}.*)?\n)+)/);
      if (!block) throw new Error(`the step running "${command}" has no multiline run: block`);
      // Stessa shell di GitHub Actions per `run`: bash -eo pipefail.
      const result = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', block[1].replace(/^ {10}/gm, '')], {
        cwd: dir,
        env: { ...process.env, GITHUB_ENV: join(dir, 'github.env'), ...env, ...githubEnv(), PATH: `${bin}:${process.env.PATH}` },
        encoding: 'utf8',
      });
      outcome.status = result.status;
      outcome.stdout += result.stdout;
      outcome.stderr += result.stderr;
      if (result.status !== 0) break;
    }
    const calls = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [];
    return { ...outcome, calls, read };
  };

  it('hands the names of the SBOM and of the two JSON reports to the later steps (#479)', () => {
    const { status, read } = runSteps([SBOM], { files: { [SBOM_FILE]: 'sbom' } });
    expect(status).toBe(0);
    expect(read('github.env')).toBe(`SBOM=${SBOM_FILE}\nAUDIT=${AUDIT}\nLICENCES=${LICENCES}\n`);
  });

  // Dal draft della Release alla Release pubblica (#480, ADR 0008, decisioni 3 e 4).
  describe('from the draft Release to the public one (#480)', () => {
    // I sette asset della Release evidence di vX.Y.Z, nell'ordine dell'ADR 0008.
    const evidence = [
      SBOM_FILE,
      `${SBOM_FILE}.sha256`,
      `thecore-auth-${VERSION}-junit.xml`,
      `thecore-auth-${VERSION}-coverage-summary.json`,
      `thecore-auth-${VERSION}.vex.cdx.json`,
      AUDIT,
      LICENCES,
    ];
    const uploaded = (names) => names.map((name) => ({ name, state: 'uploaded' }));

    const onNpm = { npmView: { stdout: `${VERSION}\n` }, gitHead: { stdout: 'publishedcommit\n' } };
    const notOnNpm = { npmView: { status: 1, stderr: 'npm error code E404\nnpm error 404 No match found\n' } };
    const release = ({ isDraft, assets = uploaded(evidence) }) => ({ ghView: { stdout: JSON.stringify({ isDraft, assets }) } });
    const noRelease = { ghView: { status: 1, stderr: 'release not found\n' } };

    const views = [`npm view thecore-auth@${VERSION} version`, `gh release view v${VERSION} --json isDraft,assets`];
    const draftFrom = (commit) =>
      `gh release create v${VERSION} ${evidence.join(' ')} --draft --target ${commit} --title v${VERSION} --generate-notes`;
    const publish = 'npm publish --access public --provenance';
    const makePublic = `gh release edit v${VERSION} --draft=false`;

    // I tre step con i file che gli step precedenti lasciano su disco; `thiscommit` è il commit della run.
    const runRelease = (state) =>
      runSteps(['gh release create', 'npm publish', 'gh release edit'], {
        files: {
          [SBOM_FILE]: 'sbom',
          [`${SBOM_FILE}.sha256`]: 'checksum',
          'reports/junit.xml': 'junit',
          'coverage/coverage-summary.json': 'coverage',
          'vex.cdx.json': 'vex',
          [AUDIT]: 'audit',
          [LICENCES]: 'licences',
        },
        env: { SBOM: SBOM_FILE, AUDIT, LICENCES, GITHUB_SHA: 'thiscommit' },
        ...state,
      });

    it('not on npm, no Release: drafts the seven assets, publishes with provenance, makes the Release public', () => {
      const { status, stderr, calls, read } = runRelease({ ...notOnNpm, ...noRelease });
      expect(stderr).toBe('');
      expect(status).toBe(0);
      expect(calls).toEqual([...views, draftFrom('thiscommit'), publish, makePublic]);
      expect(evidence.map(read)).toEqual(['sbom', 'checksum', 'junit', 'coverage', 'vex', 'audit', 'licences']);
    });

    it.each([
      ['complete', evidence],
      ['incomplete', evidence.slice(0, 2)],
    ])('not on npm, %s draft: deletes the draft, never the tag, and creates it again', (_, names) => {
      const { status, calls } = runRelease({ ...notOnNpm, ...release({ isDraft: true, assets: uploaded(names) }) });
      expect(status).toBe(0);
      expect(calls).toEqual([...views, `gh release delete v${VERSION} --yes`, draftFrom('thiscommit'), publish, makePublic]);
    });

    it('not on npm, public Release: fails before touching npm or the Release', () => {
      const { status, stderr, calls } = runRelease({ ...notOnNpm, ...release({ isDraft: false }) });
      expect(status).not.toBe(0);
      expect(calls).toEqual(views);
      expect(stderr).toContain(`Release v${VERSION} is already public but thecore-auth@${VERSION} is not on npm`);
    });

    it('on npm, complete draft: only makes it public, keeping its assets and its target commit', () => {
      // Senza --target la Release resta sul commit salvato nel draft, quello della run che ha pubblicato.
      const { status, calls } = runRelease({ ...onNpm, ...release({ isDraft: true }) });
      expect(status).toBe(0);
      expect(calls).toEqual([...views, makePublic]);
    });

    it('on npm, incomplete draft: fails and lists what is missing', () => {
      const [sbom, sha256, junit, ...missing] = evidence;
      const assets = [...uploaded([sbom, sha256]), { name: junit, state: 'starter' }];
      const { status, stderr, calls } = runRelease({ ...onNpm, ...release({ isDraft: true, assets }) });
      expect(status).not.toBe(0);
      expect(calls).toEqual(views);
      const problems = [`${junit} not uploaded (state: starter)`, ...missing.map((name) => `missing ${name}`)];
      expect(stderr).toContain(`draft of Release v${VERSION} is incomplete (${problems.join(', ')})`);
    });

    it.each([
      ['seven assets', evidence],
      ['the five assets of the versions up to 0.0.238', evidence.slice(0, 5)],
    ])('on npm, public Release with %s: does nothing and ends green', (_, names) => {
      const { status, stdout, calls } = runRelease({ ...onNpm, ...release({ isDraft: false, assets: uploaded(names) }) });
      expect(status).toBe(0);
      expect(calls).toEqual(views);
      expect(stdout).toContain(`Release v${VERSION} is already public: nothing to release`);
    });

    it('on npm, no Release: creates it with the evidence of this run, on the commit that published the version', () => {
      const { status, calls } = runRelease({ ...onNpm, ...noRelease });
      expect(status).toBe(0);
      expect(calls).toEqual([...views, `npm view thecore-auth@${VERSION} gitHead`, draftFrom('publishedcommit'), makePublic]);
    });

    it('on npm, no Release, publishing commit unknown: fails instead of tagging another commit', () => {
      const { status, stderr, calls } = runRelease({ ...onNpm, ...noRelease, gitHead: {} });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, `npm view thecore-auth@${VERSION} gitHead`]);
      expect(stderr).toContain('has no gitHead');
    });

    it('stops before npm publish when an upload fails', () => {
      const { status, calls } = runRelease({ ...notOnNpm, ...noRelease, failing: 'gh release create' });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, draftFrom('thiscommit')]);
    });

    it('stops before drafting and publishing when the old draft cannot be deleted', () => {
      const { status, calls } = runRelease({ ...notOnNpm, ...release({ isDraft: true }), failing: 'gh release delete' });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, `gh release delete v${VERSION} --yes`]);
    });

    it('ends red when the draft cannot be made public', () => {
      const { status, calls } = runRelease({ ...notOnNpm, ...noRelease, failing: 'gh release edit' });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, draftFrom('thiscommit'), publish, makePublic]);
    });

    it('leaves the Release a draft when npm publish fails', () => {
      const { status, calls } = runRelease({ ...notOnNpm, ...noRelease, failing: 'npm publish' });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, draftFrom('thiscommit'), publish]);
    });

    it('fails when npm does not answer, instead of taking the version for unpublished', () => {
      // Altrimenti cancellerebbe il draft con la Release evidence della run che ha pubblicato.
      const { status, stderr, calls } = runRelease({
        npmView: { status: 1, stderr: 'npm error code ETIMEDOUT\n' },
        ...release({ isDraft: true }),
      });
      expect(status).not.toBe(0);
      expect(calls).toEqual(views.slice(0, 1));
      expect(stderr).toContain('ETIMEDOUT');
    });

    it('fails when GitHub does not answer, instead of taking the Release for missing', () => {
      const { status, stderr, calls } = runRelease({ ...notOnNpm, ghView: { status: 1, stderr: 'HTTP 502\n' } });
      expect(status).not.toBe(0);
      expect(calls).toEqual(views);
      expect(stderr).toContain('HTTP 502');
    });

    it.each(['npm publish', 'gh release edit'])('fails "%s" when no plan came from the draft step', (command) => {
      const { status, calls } = runSteps([command]);
      expect(status).not.toBe(0);
      expect(calls).toEqual([]);
    });
  });
});
