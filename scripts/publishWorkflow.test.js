// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { readWorkflowSteps } from './workflowSteps.js';

const { workflow, steps, jobs, stepIndex, step } = readWorkflowSteps('publish.yml');

const INSTALL = 'npm ci';
const SBOM = 'npm run --silent sbom:runtime';
const VERIFY = 'npm run --silent sbom:verify';
const LINT = 'npm run lint';
const TESTS = 'npm run test:coverage';
const DRAFT = 'gh release create';
const STAGE = 'npm stage publish';
const MARK = 'gh release edit "v$VERSION" --notes';
const WAIT = 'sleep 30';
const MAKE_PUBLIC = 'gh release edit "v$VERSION" --draft=false';

describe('publish workflow of thecore-auth', () => {
  // Le chiavi di `permissions:` di un job, es. { contents: 'read' }.
  const permissions = (job) =>
    Object.fromEntries([...jobs[job].match(/^ {4}permissions:\n((?: {6}.+\n)+)/m)[1].matchAll(/^ {6}([\w-]+): (\w+)/gm)].map(([, k, v]) => [k, v]));

  it('chains three jobs, each with only the permissions it needs (ADR 0017)', () => {
    expect(Object.keys(jobs)).toEqual(['build', 'stage', 'release']);
    expect(jobs.stage).toMatch(/^ {4}needs: build$/m);
    expect(jobs.release).toMatch(/^ {4}needs: stage$/m);
    // Senza permessi di default, un job che li dimenticasse non ne avrebbe nessuno.
    expect(workflow).toMatch(/^permissions: \{\}$/m);
    expect(permissions('build')).toEqual({ contents: 'read' });
    expect(permissions('stage')).toEqual({ contents: 'write', 'id-token': 'write' });
    expect(permissions('release')).toEqual({ contents: 'write' });
  });

  it('can be started by hand, for a version whose run is missing or too old to re-run', () => {
    expect(workflow).toMatch(/^on:\n(?: {2,}.*\n)* {2}workflow_dispatch:/m);
  });

  it('stages from the GitHub environment "npm", which only the stage job uses', () => {
    expect(jobs.stage).toMatch(/^ {4}environment: npm$/m);
    expect(jobs.build + jobs.release).not.toMatch(/environment:/);
  });

  it('runs no dependency and no package script outside the build job', () => {
    // Chi gira nel job con id-token: write può chiedere l'identità del workflow su npm.
    expect(jobs.stage + jobs.release).not.toMatch(/npm (?:ci|install|i|run|test|exec|start|pack|rebuild)\b|npx /);
    expect(step(STAGE)).toMatch(/npm stage publish .*--ignore-scripts/);
  });

  it('keeps no npm token, in any workflow', () => {
    // npm userebbe un token rimasto in silenzio, nascondendo un trusted publisher sbagliato.
    const folder = new URL('../.github/workflows/', import.meta.url);
    for (const name of readdirSync(folder)) {
      expect(readFileSync(new URL(name, folder), 'utf8')).not.toMatch(/NPM_TOKEN|NODE_AUTH_TOKEN|_authToken/);
    }
  });

  it('never publishes directly: the trusted publisher only allows staging', () => {
    expect(steps.join('')).not.toMatch(/npm publish/);
  });

  it('hands dist/ and the release evidence from the build job to the stage job', () => {
    expect(jobs.build).toMatch(/uses: actions\/upload-artifact@.*\n {8}with:\n {10}name: publish-handover\n {10}path: \|\n {12}dist\/\n {12}release-evidence\/\n/);
    expect(jobs.build).toMatch(/^ {10}if-no-files-found: error$/m);
    // In una cartella a parte: nessun file dell'artifact può sostituire quelli del checkout.
    expect(jobs.stage).toMatch(/uses: actions\/download-artifact@.*\n {8}with:\n {10}name: publish-handover\n {10}path: handover$/m);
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
      expect(index).toBeLessThan(stepIndex(STAGE));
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
    expect(stepIndex('npm run build')).toBeLessThan(stepIndex(STAGE));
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
    expect(index).toBeLessThan(stepIndex(STAGE));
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

  it('drafts the Release, stages, marks the draft, waits, then makes the Release public (ADR 0017)', () => {
    const order = ['npm run build', DRAFT, STAGE, MARK, WAIT, MAKE_PUBLIC].map(stepIndex);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(order.length);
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

  // I valori `${{ … }}` che il job di release riceve da quello di stage, risolti come GitHub: `env:` del
  // job release → `outputs:` del job stage → GITHUB_OUTPUT dello step con `id: stage`.
  const releaseEnv = (stepOutputs) =>
    Object.fromEntries(
      [...jobs.release.matchAll(/^ {6}(\w+): \$\{\{ needs\.stage\.outputs\.(\w+) \}\}$/gm)].map(([, variable, output]) => {
        const source = jobs.stage.match(new RegExp(`^ {6}${output}: \\$\\{\\{ steps\\.stage\\.outputs\\.(\\w+) \\}\\}$`, 'm'));
        if (!source) throw new Error(`the stage job has no output "${output}"`);
        return [variable, stepOutputs[source[1]] ?? ''];
      }),
    );

  const parseVariables = (text = '') => Object.fromEntries(text.split('\n').filter(Boolean).map((line) => line.split(/=(.*)/s, 2)));

  // Esegue in ordine gli step che contengono `commands`, come GitHub Actions: le variabili scritte in
  // GITHUB_ENV passano agli step seguenti dello stesso job, quelle di GITHUB_OUTPUT al job di release, e
  // il primo errore ferma la run. `npm`, `gh` e `sleep` nel PATH sono finti: ogni chiamata finisce in
  // calls.log. `npm view`, `gh release view` e `npm stage publish` rispondono con `npmView`, `ghView`,
  // `ghNotes` e `staged` ({ status, stdout, stderr }); `integrity` è una lista di risposte, una per
  // chiamata (l'ultima si ripete); ogni altra chiamata che inizia con `failing` esce con 1.
  const runSteps = (
    commands,
    { npmView = {}, gitHead = {}, integrity = [{}], ghView = {}, ghNotes = {}, staged = {}, failing, files = {}, env = {}, outputs = {} } = {},
  ) => {
    dir = mkdtempSync(join(tmpdir(), 'publish-step-'));
    const bin = join(dir, '.bin');
    const log = join(bin, 'calls.log');
    mkdirSync(bin);
    const answer = (name, { status = 0, stdout = '', stderr = '' }) => {
      writeFileSync(join(bin, `${name}.out`), stdout);
      writeFileSync(join(bin, `${name}.err`), stderr);
      return `cat "${bin}/${name}.out"; cat "${bin}/${name}.err" >&2; exit ${status}`;
    };
    // Una risposta diversa a ogni chiamata, contando le righe già presenti in calls.log.
    const answers = (name, list) =>
      `n=$(grep -c "dist.integrity" "${log}"); [ "$n" -gt ${list.length} ] && n=${list.length}; case "$n" in ${list
        .map((item, i) => `${i + 1}) ${answer(`${name}${i}`, item)} ;;`)
        .join(' ')} esac`;
    const fake = (name, views) => {
      const cases = failing ? [`  "${failing}"*) echo "${failing} failed" >&2; exit 1 ;;\n`] : [];
      cases.push(...Object.entries(views).map(([pattern, body]) => `  ${pattern}) ${body} ;;\n`));
      writeFileSync(join(bin, name), `#!/bin/bash\necho "${name} $*" >> "${log}"\ncase "${name} $*" in\n${cases.join('')}esac\n`);
      chmodSync(join(bin, name), 0o755);
    };
    fake('npm', {
      '"npm view "*" dist.integrity"': answers('integrity', integrity),
      '"npm view "*" gitHead"': answer('head', gitHead),
      '"npm view "*': answer('npm', npmView),
      '"npm stage publish "*': answer('staged', staged),
    });
    fake('gh', {
      '"gh release view "*" --json isDraft,body,targetCommitish"': answer('notes', ghNotes),
      '"gh release view "*': answer('gh', ghView),
    });
    fake('sleep', {});
    for (const [path, content] of Object.entries({ 'package.json': JSON.stringify({ name: 'thecore-auth', version: VERSION }), ...files })) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
    const read = (path) => (existsSync(join(dir, path)) ? readFileSync(join(dir, path), 'utf8') : undefined);
    const outcome = { status: 0, stdout: '', stderr: '' };
    for (const command of commands) {
      // Il blocco `run: |` finisce alla prima riga non vuota indentata meno del suo contenuto (es.
      // `env:`); le righe vuote ne fanno parte.
      const block = step(command).match(/run: \|\n((?:(?: {10}.*)?\n)+)/);
      if (!block) throw new Error(`the step running "${command}" has no multiline run: block`);
      const jobEnv = jobs.release.includes(step(command))
        ? { GITHUB_SHA: 'thiscommit', ...releaseEnv({ ...outputs, ...parseVariables(read('github.output')) }) }
        : { GITHUB_SHA: 'thiscommit', ...env, ...parseVariables(read('github.env')) };
      // Stessa shell di GitHub Actions per `run`: bash -eo pipefail.
      const result = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', block[1].replace(/^ {10}/gm, '')], {
        cwd: dir,
        env: {
          ...process.env,
          GITHUB_ENV: join(dir, 'github.env'),
          GITHUB_OUTPUT: join(dir, 'github.output'),
          GITHUB_STEP_SUMMARY: join(dir, 'summary.md'),
          ...jobEnv,
          PATH: `${bin}:${process.env.PATH}`,
        },
        encoding: 'utf8',
      });
      outcome.status = result.status;
      outcome.stdout += result.stdout;
      outcome.stderr += result.stderr;
      if (result.status !== 0) break;
    }
    const calls = existsSync(log) ? readFileSync(log, 'utf8').trim().split(/\n(?=(?:npm|gh|sleep) )/) : [];
    return { ...outcome, calls, read };
  };

  it('hands the names of the SBOM and of the two JSON reports to the later steps (#479)', () => {
    const { status, read } = runSteps([SBOM], { files: { [SBOM_FILE]: 'sbom' } });
    expect(status).toBe(0);
    expect(read('github.env')).toBe(`SBOM=${SBOM_FILE}\nAUDIT=${AUDIT}\nLICENCES=${LICENCES}\n`);
  });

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

  it('gathers the seven evidence files of the run under their versioned names', () => {
    const { status, read } = runSteps(['mkdir release-evidence'], {
      files: {
        [SBOM_FILE]: 'sbom',
        [`${SBOM_FILE}.sha256`]: 'checksum',
        'reports/junit.xml': 'junit',
        'coverage/coverage-summary.json': 'coverage',
        'vex.cdx.json': 'vex',
        [AUDIT]: 'audit',
        [LICENCES]: 'licences',
      },
      env: { SBOM: SBOM_FILE, AUDIT, LICENCES },
    });
    expect(status).toBe(0);
    expect(evidence.map((name) => read(`release-evidence/${name}`))).toEqual([
      'sbom',
      'checksum',
      'junit',
      'coverage',
      'vex',
      'audit',
      'licences',
    ]);
  });

  // Dal draft della Release alla Release pubblica: la tabella dell'ADR 0017, decisione 6.
  describe('from the draft Release to the public one (#490)', () => {
    const INTEGRITY = 'sha512-staged+/A==';
    const OTHER = 'sha512-other+/B==';
    const markOf = (integrity) => `<!-- staged-integrity: ${integrity} -->`;
    const uploaded = (names) => names.map((name) => ({ name, state: 'uploaded' }));

    const e404 = { status: 1, stderr: 'npm error code E404\nnpm error 404 No match found\n' };
    const down = { status: 1, stderr: 'npm error code ETIMEDOUT\n' };
    const found = (integrity) => ({ stdout: `${integrity}\n` });
    const onNpm = { npmView: { stdout: `${VERSION}\n` }, gitHead: { stdout: 'publishedcommit\n' }, integrity: [found(INTEGRITY)] };
    const notOnNpm = { npmView: e404, integrity: [found(INTEGRITY)] };
    const release = ({ isDraft, assets = uploaded(evidence), body = 'Notes' }) => ({
      ghView: { stdout: JSON.stringify({ isDraft, assets, body }) },
    });
    const noRelease = { ghView: { status: 1, stderr: 'release not found\n' } };
    const notes = (body, { isDraft = true, targetCommitish = 'thiscommit' } = {}) => ({
      stdout: JSON.stringify({ isDraft, body, targetCommitish }),
    });
    const staged = {
      stdout: JSON.stringify({ 'thecore-auth': { version: VERSION, integrity: INTEGRITY, shasum: 'theshasum', stageId: 'thestageid' } }),
    };

    const views = [`npm view thecore-auth@${VERSION} version`, `gh release view v${VERSION} --json isDraft,assets,body`];
    const draftFrom = (commit) =>
      `gh release create v${VERSION} ${evidence.map((name) => `handover/release-evidence/${name}`).join(' ')} --draft --target ${commit} --title v${VERSION} --generate-notes`;
    const stage = 'npm stage publish --ignore-scripts --access public --provenance --json --loglevel verbose';
    const viewNotes = `gh release view v${VERSION} --json isDraft,body,targetCommitish`;
    const mark = `gh release edit v${VERSION} --notes Notes\n\n${markOf(INTEGRITY)}`;
    const askNpm = `npm view thecore-auth@${VERSION} dist.integrity`;
    const makePublic = `gh release edit v${VERSION} --draft=false`;
    const approved = [viewNotes, mark, askNpm, makePublic];

    const STAGE_JOB = [DRAFT, STAGE];
    const RELEASE_JOB = [MARK, WAIT, MAKE_PUBLIC];
    const run = (state, commands = [...STAGE_JOB, ...RELEASE_JOB]) =>
      runSteps(commands, { files: { 'handover/dist/index.js': 'built' }, ghNotes: notes('Notes'), staged, ...state });
    // "Re-run failed jobs": gira solo il job di release, con gli output che lo stage aveva lasciato.
    const rerunRelease = (state) => run({ outputs: { version: VERSION, plan: 'stage', integrity: INTEGRITY }, ...state }, RELEASE_JOB);

    it('not on npm, no Release: drafts, stages the built dist/, marks the draft, waits, makes the Release public', () => {
      const { status, stderr, calls, read } = run({ ...notOnNpm, ...noRelease });
      expect(stderr).toBe('');
      expect(status).toBe(0);
      expect(calls).toEqual([...views, draftFrom('thiscommit'), stage, ...approved]);
      expect(read('dist/index.js')).toBe('built');
    });

    it('gives the maintainer version, commit and integrity to compare before approving', () => {
      const summary = run({ ...notOnNpm, ...noRelease }, STAGE_JOB).read('summary.md');
      for (const value of [VERSION, 'thiscommit', INTEGRITY, 'theshasum', 'npm stage approve thestageid']) expect(summary).toContain(value);
    });

    it.each([
      ['complete', evidence],
      ['incomplete', evidence.slice(0, 2)],
    ])('not on npm, %s draft without the mark: deletes the draft, never the tag, and creates it again', (_, names) => {
      const { status, calls } = run({ ...notOnNpm, ...release({ isDraft: true, assets: uploaded(names) }) });
      expect(status).toBe(0);
      expect(calls).toEqual([...views, `gh release delete v${VERSION} --yes`, draftFrom('thiscommit'), stage, ...approved]);
    });

    it('not on npm, draft marked as staged: leaves it as it is and ends green', () => {
      const { status, stdout, calls } = run({ ...notOnNpm, ...release({ isDraft: true, body: `Notes\n\n${markOf(INTEGRITY)}` }) });
      expect(status).toBe(0);
      expect(calls).toEqual(views);
      expect(stdout).toContain(`thecore-auth@${VERSION} is staged and waits for approval`);
    });

    it('not on npm, public Release: fails before touching npm or the Release', () => {
      const { status, stderr, calls } = run({ ...notOnNpm, ...release({ isDraft: false }) });
      expect(status).not.toBe(0);
      expect(calls).toEqual(views);
      expect(stderr).toContain(`Release v${VERSION} is already public but thecore-auth@${VERSION} is not on npm`);
    });

    it.each([
      ['marked as staged', `Notes\n\n${markOf(INTEGRITY)}`],
      ['without the mark', 'Notes'],
    ])('on npm, complete draft %s: only makes it public, keeping its assets and its target commit', (_, body) => {
      // Senza --target la Release resta sul commit salvato nel draft, quello della run che ha pubblicato.
      const { status, calls } = run({ ...onNpm, ...release({ isDraft: true, body }) });
      expect(status).toBe(0);
      expect(calls).toEqual([...views, askNpm, makePublic]);
    });

    it('on npm, incomplete draft: fails and lists what is missing', () => {
      const [sbom, sha256, junit, ...missing] = evidence;
      const assets = [...uploaded([sbom, sha256]), { name: junit, state: 'starter' }];
      const { status, stderr, calls } = run({ ...onNpm, ...release({ isDraft: true, assets }) });
      expect(status).not.toBe(0);
      expect(calls).toEqual(views);
      const problems = [`${junit} not uploaded (state: starter)`, ...missing.map((name) => `missing ${name}`)];
      expect(stderr).toContain(`draft of Release v${VERSION} is incomplete (${problems.join(', ')})`);
    });

    it.each([
      ['seven assets', evidence],
      ['the five assets of the versions up to 0.0.238', evidence.slice(0, 5)],
    ])('on npm, public Release with %s: does nothing and ends green', (_, names) => {
      const { status, stdout, calls } = run({ ...onNpm, ...release({ isDraft: false, assets: uploaded(names) }) });
      expect(status).toBe(0);
      expect(calls).toEqual(views);
      expect(stdout).toContain(`Release v${VERSION} is already public: nothing to release`);
    });

    it('on npm, no Release: creates it with the evidence of this run, on the commit that published the version', () => {
      const { status, calls } = run({ ...onNpm, ...noRelease });
      expect(status).toBe(0);
      expect(calls).toEqual([...views, `npm view thecore-auth@${VERSION} gitHead`, draftFrom('publishedcommit'), askNpm, makePublic]);
    });

    it('on npm, no Release, publishing commit unknown: fails instead of tagging another commit', () => {
      const { status, stderr, calls } = run({ ...onNpm, ...noRelease, gitHead: {} });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, `npm view thecore-auth@${VERSION} gitHead`]);
      expect(stderr).toContain('has no gitHead');
    });

    it('stops before staging when an upload fails', () => {
      const { status, calls } = run({ ...notOnNpm, ...noRelease, failing: 'gh release create' });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, draftFrom('thiscommit')]);
    });

    it('stops before drafting and staging when the old draft cannot be deleted', () => {
      const { status, calls } = run({ ...notOnNpm, ...release({ isDraft: true }), failing: 'gh release delete' });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, `gh release delete v${VERSION} --yes`]);
    });

    it('leaves the draft without the mark when npm refuses to stage', () => {
      const { status, stderr, calls } = run({ ...notOnNpm, ...noRelease, failing: 'npm stage publish' });
      expect(status).not.toBe(0);
      expect(stderr).toContain('npm stage publish failed');
      expect(calls).toEqual([...views, draftFrom('thiscommit'), stage]);
    });

    it('fails when npm stages without saying the integrity, instead of approving blindly', () => {
      const { status, stderr, calls } = run({ ...notOnNpm, ...noRelease, staged: { stdout: '{"thecore-auth":{}}' } });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, draftFrom('thiscommit'), stage]);
      expect(stderr).toContain('did not report the integrity');
    });

    it('fails when npm does not answer, instead of taking the version for unpublished', () => {
      // Altrimenti cancellerebbe il draft con la Release evidence della run che ha pubblicato.
      const { status, stderr, calls } = run({ npmView: down, ...release({ isDraft: true }) });
      expect(status).not.toBe(0);
      expect(calls).toEqual(views.slice(0, 1));
      expect(stderr).toContain('ETIMEDOUT');
    });

    it('fails when GitHub does not answer, instead of taking the Release for missing', () => {
      const { status, stderr, calls } = run({ ...notOnNpm, ghView: { status: 1, stderr: 'HTTP 502\n' } });
      expect(status).not.toBe(0);
      expect(calls).toEqual(views);
      expect(stderr).toContain('HTTP 502');
    });

    it('waits while npm does not know the version, then makes the Release public', () => {
      const { status, calls } = rerunRelease({ integrity: [e404, e404, found(INTEGRITY)] });
      expect(status).toBe(0);
      expect(calls).toEqual([viewNotes, mark, askNpm, 'sleep 30', askNpm, 'sleep 30', askNpm, makePublic]);
    });

    it('fails after 30 minutes without approval, saying what to do, and the Release stays a draft', () => {
      const { status, stderr, calls } = rerunRelease({ integrity: [e404] });
      expect(status).not.toBe(0);
      expect(calls.filter((call) => call === 'sleep 30')).toHaveLength(60);
      expect(calls).not.toContain(makePublic);
      expect(stderr).toContain('not approved within 30 minutes');
      expect(stderr).toContain('Re-run failed jobs');
    });

    it('"Re-run failed jobs" after the approval keeps the mark and makes the Release public', () => {
      const { status, calls } = rerunRelease({ ghNotes: notes(`Notes\n\n${markOf(INTEGRITY)}`), integrity: [found(INTEGRITY)] });
      expect(status).toBe(0);
      expect(calls).toEqual([viewNotes, askNpm, makePublic]);
    });

    it('"Re-run failed jobs" on a Release already public leaves its notes alone', () => {
      const { status, calls } = rerunRelease({ ghNotes: notes('Notes', { isDraft: false }), integrity: [found(INTEGRITY)] });
      expect(status).toBe(0);
      expect(calls).not.toContain(mark);
    });

    it('stops on a draft marked by another staged version', () => {
      const { status, stderr, calls } = rerunRelease({ ghNotes: notes(markOf(OTHER)) });
      expect(status).not.toBe(0);
      expect(calls).toEqual([viewNotes]);
      expect(stderr).toContain('another staged version');
    });

    it('stops on a draft that a later run created again from another commit', () => {
      // Altrimenti la Release avrebbe il tag e la Release evidence di un commit diverso da quello in stage.
      const { status, stderr, calls } = rerunRelease({ ghNotes: notes('Notes', { targetCommitish: 'latercommit' }) });
      expect(status).not.toBe(0);
      expect(calls).toEqual([viewNotes]);
      expect(stderr).toContain('latercommit');
    });

    it('stops when the integrity on npm is not the staged one, and the Release stays a draft', () => {
      const { status, stderr, calls } = rerunRelease({ integrity: [found(OTHER)] });
      expect(status).not.toBe(0);
      expect(calls).toEqual([viewNotes, mark, askNpm]);
      expect(stderr).toContain(`has integrity ${OTHER}, not the staged ${INTEGRITY}`);
    });

    it('checks the integrity in the mark also when a later run finds the version on npm', () => {
      const { status, calls } = run({ ...onNpm, ...release({ isDraft: true, body: markOf(OTHER) }) });
      expect(status).not.toBe(0);
      expect(calls).toEqual([...views, askNpm]);
    });

    it('stops waiting when npm does not answer, instead of taking the version for not approved', () => {
      const { status, stderr, calls } = rerunRelease({ integrity: [e404, down] });
      expect(status).not.toBe(0);
      expect(calls).toEqual([viewNotes, mark, askNpm, 'sleep 30', askNpm]);
      expect(stderr).toContain('ETIMEDOUT');
    });

    it.each(['gh release view', 'gh release edit'])('ends red when "%s" fails in the release job', (failing) => {
      const { status, calls } = rerunRelease({ failing });
      expect(status).not.toBe(0);
      expect(calls).not.toContain(makePublic);
    });

    it.each([STAGE, MARK, WAIT, MAKE_PUBLIC])('fails "%s" when no plan came from the steps before', (command) => {
      const { status, calls } = runSteps([command]);
      expect(status).not.toBe(0);
      expect(calls).toEqual([]);
    });
  });
});
