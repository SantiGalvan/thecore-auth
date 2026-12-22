// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readWorkflowSteps } from './workflowSteps.js';

const { workflow, steps, stepIndex, step, named } = readWorkflowSteps('nightly-supply-chain.yml');

const ISSUE = 'gh issue list';
const SBOM = 'npm run --silent sbom:runtime';

// Blocco YAML di primo livello `key:` fino alla chiave successiva di primo livello.
const block = (key) => workflow.match(new RegExp(`^${key}:\\n((?: .*\\n|\\n)*)`, 'm'))?.[1] ?? '';

describe('nightly supply-chain workflow of thecore-auth', () => {
  it('runs every day on a schedule and by manual dispatch', () => {
    expect(block('on')).toMatch(/^ {2}schedule:\n {4}- cron: '\d+ \d+ \* \* \*'$/m);
    expect(block('on')).toMatch(/^ {2}workflow_dispatch:/m);
  });

  it('has no trigger other than the schedule and manual dispatch', () => {
    // Il trigger push temporaneo usato per verificare il ciclo dell'issue non deve arrivare su main.
    const triggers = (block('on').match(/^ {2}[a-z_]+(?=:)/gm) ?? []).map((t) => t.trim());
    expect(triggers).toEqual(['schedule', 'workflow_dispatch']);
  });

  it('runs the job only on main, so a dispatch from another branch never touches the issue', () => {
    expect(workflow).toMatch(/^ {4}if: github\.ref == 'refs\/heads\/main'$/m);
  });

  it('grants the workflow token no write permission other than issues', () => {
    const permissions = block('permissions').trim().split('\n').map((line) => line.trim());
    expect(permissions).toContain('issues: write');
    expect(permissions.filter((line) => /: write$/.test(line))).toEqual(['issues: write']);
  });

  it.each([SBOM, 'npm run --silent audit:runtime', 'npm run --silent licence-check'])(
    'runs "%s" without stopping before the issue step',
    (check) => {
      // Senza continue-on-error il primo controllo rosso salterebbe il secondo e l'issue.
      expect(step(check)).toMatch(/continue-on-error: true/);
    },
  );

  it('passes the VEX file of the repository to the audit (ADR 0011)', () => {
    expect(step('audit:runtime')).toMatch(/npm run --silent audit:runtime -- --vex vex\.cdx\.json/);
  });

  it('opens, updates or closes the supply-chain issue after a failed check but not after a cancel', () => {
    const issue = step(ISSUE);
    // !cancelled() e non always(): una run annullata non deve aprire o commentare l'issue.
    expect(issue).toMatch(/^\s+if: \$\{\{ !cancelled\(\) \}\}$/m);
    expect(issue).toMatch(/--label "\$LABEL"/);
    expect(issue).toMatch(/LABEL=supply-chain/);
    for (const command of ['gh issue create', 'gh issue comment', 'gh issue close', 'gh label create']) {
      expect(issue).toContain(command);
    }
  });

  it.each([
    ['audit:runtime', 'AUDIT'],
    ['licence-check', 'LICENCES'],
  ])('makes "%s" write its JSON report for the nightly evidence', (check, variable) => {
    expect(step(check)).toMatch(new RegExp(`run: npm run --silent ${check} -- .*--report "\\$${variable}" 2>&1 \\| tee`));
  });

  it('keeps the nightly evidence as one artifact for 90 days, also after a failed check but not after a cancel', () => {
    expect(workflow.match(/uses: actions\/upload-artifact@/g)).toHaveLength(1);
    const upload = named('Keep the nightly evidence');
    expect(upload).toMatch(/^\s+if: \$\{\{ !cancelled\(\) \}\}$/m);
    expect(upload).toMatch(/^\s+name: nightly-evidence$/m);
    expect(upload).toMatch(/^\s+retention-days: 90$/m);
    const paths = upload.match(/path: \|\n((?: {12}.*\n)+)/)[1].trim().split(/\n\s*/);
    expect(paths).toEqual(['${{ env.SBOM }}', '${{ env.SBOM }}.sha256', '${{ env.AUDIT }}', '${{ env.LICENCES }}']);
    // Dopo i controlli che scrivono i file.
    for (const check of [SBOM, 'audit:runtime', 'licence-check']) {
      expect(steps.indexOf(upload)).toBeGreaterThan(stepIndex(check));
    }
  });

  it.each([
    [SBOM, 'sbom', 'SBOM_OUTCOME'],
    ['audit:runtime', 'audit', 'AUDIT_OUTCOME'],
    ['licence-check', 'licences', 'LICENCES_OUTCOME'],
  ])('hands the outcome of "%s" to the issue step', (check, id, variable) => {
    // I test in shell danno loro gli esiti allo step: qui si controlla che arrivino dallo step giusto.
    expect(step(check)).toMatch(new RegExp(`^\\s+id: ${id}$`, 'm'));
    expect(step(ISSUE)).toContain(`          ${variable}: \${{ steps.${id}.outcome }}\n`);
  });

  it('assigns the issue to the owner of the repository, who is the maintainer', () => {
    expect(step(ISSUE)).toContain('          MAINTAINER: ${{ github.repository_owner }}\n');
  });

  it('serialises overlapping runs so they cannot open two issues', () => {
    expect(block('concurrency')).toMatch(/cancel-in-progress: false/);
  });

  it('fails the run after the issue step when a check failed', () => {
    expect(stepIndex('exit 1')).toBe(steps.length - 1);
    expect(stepIndex('exit 1')).toBeGreaterThan(stepIndex(ISSUE));
    expect(steps.at(-1)).toMatch(
      /if: steps\.sbom\.outcome != 'success' \|\| steps\.audit\.outcome != 'success' \|\| steps\.licences\.outcome != 'success'$/m,
    );
  });
});

describe('nightly supply-chain workflow steps run in a shell', () => {
  const RUN_URL = 'https://github.com/owner/repo/actions/runs/1';
  let dir;

  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  // Esegue lo script `run` dello step che contiene `command` in una directory temporanea con i file
  // `files`, e con `npm` e `gh` finti nel PATH: `fakes` ne dà il corpo sh, ogni chiamata finisce in `calls`.
  const runStep = (command, { fakes = {}, files = {}, env = {} } = {}) => {
    dir = mkdtempSync(join(tmpdir(), 'nightly-step-'));
    const bin = join(dir, '.bin');
    const log = join(bin, 'calls.log');
    mkdirSync(bin);
    for (const name of ['npm', 'gh']) {
      writeFileSync(join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n${fakes[name] ?? ''}\n`);
      chmodSync(join(bin, name), 0o755);
    }
    for (const [path, content] of Object.entries(files)) writeFileSync(join(dir, path), content);
    const run = step(command).match(/run: \|\n((?:(?: {10}.*)?\n)+)/);
    if (!run) throw new Error(`the step running "${command}" has no multiline run: block`);
    // Stessa shell di GitHub Actions per `shell: bash`.
    const result = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', run[1].replace(/^ {10}/gm, '')], {
      cwd: dir,
      env: { ...process.env, GITHUB_ENV: join(dir, 'github.env'), ...env, PATH: `${bin}:${process.env.PATH}` },
      encoding: 'utf8',
    });
    const read = (path) => (existsSync(join(dir, path)) ? readFileSync(join(dir, path), 'utf8') : undefined);
    const calls = read('.bin/calls.log')?.trim().split('\n') ?? [];
    return { status: result.status, stdout: result.stdout, stderr: result.stderr, calls, read };
  };

  it('names the evidence files before any check, so a failed SBOM leaves the reports their names', () => {
    const { status, read } = runStep('GITHUB_ENV', { files: { 'package.json': '{"version":"1.2.3"}' } });
    expect(status).toBe(0);
    expect(read('github.env')).toBe(
      'SBOM=thecore-auth-1.2.3.cdx.json\nAUDIT=thecore-auth-1.2.3-audit.json\nLICENCES=thecore-auth-1.2.3-licences.json\n',
    );
    expect(stepIndex('GITHUB_ENV')).toBeLessThan(stepIndex(SBOM));
  });

  describe('SBOM check', () => {
    const sbom = 'thecore-auth-1.2.3.cdx.json';
    const generate = `npm run --silent sbom:runtime -- --out ${sbom}`;
    const verify = `npm run --silent sbom:verify -- ${sbom}`;
    // `npm` finto: genera l'SBOM e fallisce nello script `failing`, se dato.
    const npm = (failing = 'none') =>
      `case "$3" in\n  ${failing}) echo "${failing} broke" >&2; exit 1 ;;\n  sbom:runtime) echo sbom > "$6" ;;\nesac`;

    it('generates the runtime SBOM with its sha256, then verifies it', () => {
      const { status, calls, read } = runStep(SBOM, { fakes: { npm: npm() }, env: { SBOM: sbom } });
      expect(status).toBe(0);
      expect(calls).toEqual([generate, verify]);
      // sha256 di "sbom\n", nel formato di sha256sum.
      expect(read(`${sbom}.sha256`)).toBe(`bc2739c9810e2fa0e31248c5729de8386b7f48f8c77c5b2f2ed7478403d369ed  ${sbom}\n`);
    });

    it.each([
      ['sbom:runtime', [generate]],
      ['sbom:verify', [generate, verify]],
    ])('fails when "%s" fails, and keeps its output for the issue', (failing, expected) => {
      const { status, calls, read } = runStep(SBOM, { fakes: { npm: npm(failing) }, env: { SBOM: sbom } });
      expect(status).not.toBe(0);
      expect(calls).toEqual(expected);
      expect(read('sbom.txt')).toContain(`${failing} broke`);
    });
  });

  describe('supply-chain issue', () => {
    const passed = { SBOM_OUTCOME: 'success', AUDIT_OUTCOME: 'success', LICENCES_OUTCOME: 'success' };

    // Esegue lo step dell'issue con le issue aperte `open`. Il `gh` finto applica il filtro `--jq` con jq
    // (lo stesso linguaggio di gh), salva il corpo inviato in sent.md e fallisce nel sottocomando `failing`.
    const runIssue = ({ open = [], outcomes = {}, files, failing = 'none' } = {}) =>
      runStep(ISSUE, {
        files: { ...files, 'open.json': JSON.stringify(open) },
        fakes: {
          gh: [
            `[ "$2" = "${failing}" ] && exit 1`,
            'sub="$2"',
            'while [ $# -gt 0 ]; do',
            '  case "$1" in',
            '    --jq) [ "$sub" = list ] && jq -r "$2" open.json ;;',
            '    --body-file) cp "$2" sent.md ;;',
            '  esac',
            '  shift',
            'done',
            '[ "$sub" = create ] && echo https://github.com/owner/repo/issues/7',
            'exit 0',
          ].join('\n'),
        },
        env: { ...passed, ...outcomes, RUN_URL, GITHUB_REF_NAME: 'main', MAINTAINER: 'maintainer' },
      });

    // I sottocomandi di `gh` lanciati, senza argomenti: "issue list", "issue create"…
    const commands = (calls) => calls.map((call) => call.split(' ').slice(1, 3).join(' '));
    const issue = (number, ...logins) => ({ number, assignees: logins.map((login) => ({ login })) });

    it('does nothing on a green night with no open issue', () => {
      const { status, calls } = runIssue();
      expect(status).toBe(0);
      expect(commands(calls)).toEqual(['issue list']);
    });

    it('closes the open issue on the first green night', () => {
      const { status, calls } = runIssue({ open: [issue(5, 'maintainer')] });
      expect(status).toBe(0);
      expect(commands(calls)).toEqual(['issue list', 'issue close']);
      expect(calls[1]).toMatch(/^gh issue close 5 /);
      expect(calls[1]).toContain(RUN_URL);
    });

    it.each([
      ['SBOM', 'SBOM_OUTCOME', 'sbom.txt'],
      ['Audit', 'AUDIT_OUTCOME', 'audit.txt'],
      ['Licence check', 'LICENCES_OUTCOME', 'licences.txt'],
    ])('opens one labelled issue that names the failed check: %s', (name, variable, output) => {
      const { status, calls, read } = runIssue({
        outcomes: { [variable]: 'failure' },
        files: { [output]: `what broke in ${name}` },
      });
      expect(status).toBe(0);
      expect(commands(calls).filter((c) => c === 'issue create')).toHaveLength(1);
      expect(calls.find((c) => c.startsWith('gh issue create'))).toContain('--label supply-chain');
      const failedRows = read('sent.md').match(/^\|.*❌ failed \|$/gm);
      expect(failedRows).toHaveLength(1);
      expect(failedRows[0]).toMatch(new RegExp(`^\\| ${name} `));
      expect(read('sent.md').match(/✅ passed/g)).toHaveLength(2);
      expect(read('sent.md')).toContain(`what broke in ${name}`);
      expect(read('sent.md')).toContain(RUN_URL);
    });

    it('counts a check that did not run as failed', () => {
      const { calls, read } = runIssue({ outcomes: { SBOM_OUTCOME: 'skipped' } });
      expect(commands(calls)).toContain('issue create');
      expect(read('sent.md')).toMatch(/^\| SBOM .*not run \(`skipped`\) \|$/m);
    });

    it('comments on the oldest open issue instead of opening another', () => {
      const { status, calls } = runIssue({
        open: [issue(9, 'maintainer'), issue(5, 'maintainer')],
        outcomes: { AUDIT_OUTCOME: 'failure' },
      });
      expect(status).toBe(0);
      expect(commands(calls)).toEqual(['issue list', 'issue comment']);
      expect(calls[1]).toMatch(/^gh issue comment 5 /);
    });

    const failedNight = { outcomes: { AUDIT_OUTCOME: 'failure' } };

    it('assigns the issue it opens to the maintainer', () => {
      const { status, calls } = runIssue(failedNight);
      expect(status).toBe(0);
      // Assegnazione a parte: con --assignee un'assegnazione rifiutata impedirebbe di aprire l'issue.
      expect(calls.find((c) => c.startsWith('gh issue create'))).not.toContain('--assignee');
      expect(calls.at(-1)).toBe('gh issue edit https://github.com/owner/repo/issues/7 --add-assignee maintainer');
    });

    it('assigns an open issue that nobody is assigned to at the next failure', () => {
      const { status, calls } = runIssue({ ...failedNight, open: [issue(9, 'maintainer'), issue(5)] });
      expect(status).toBe(0);
      expect(commands(calls)).toEqual(['issue list', 'issue comment', 'issue edit']);
      expect(calls.at(-1)).toBe('gh issue edit 5 --add-assignee maintainer');
    });

    it('leaves the assignee of an open issue as it is', () => {
      const { calls } = runIssue({ ...failedNight, open: [issue(5, 'colleague')] });
      expect(commands(calls)).toEqual(['issue list', 'issue comment']);
    });

    it.each([
      ['opened', [], 'issue create'],
      ['commented', [issue(5)], 'issue comment'],
    ])('still has the issue %s when the assignment fails, and says so in the run', (_, open, command) => {
      const { status, stdout, calls } = runIssue({ ...failedNight, open, failing: 'edit' });
      expect(status).toBe(0);
      expect(commands(calls)).toContain(command);
      expect(stdout).toMatch(/^::warning::.*maintainer/m);
    });

    it('stops without opening an issue when the open ones cannot be listed', () => {
      const { status, calls } = runIssue({ outcomes: { AUDIT_OUTCOME: 'failure' }, failing: 'list' });
      expect(status).not.toBe(0);
      expect(commands(calls)).toEqual(['issue list']);
    });

    it('keeps the issue under the body limit of GitHub when every output is huge', () => {
      const huge = 'x'.repeat(70000);
      const { read } = runIssue({
        outcomes: { SBOM_OUTCOME: 'failure', AUDIT_OUTCOME: 'failure', LICENCES_OUTCOME: 'failure' },
        files: { 'sbom.txt': huge, 'audit.txt': huge, 'licences.txt': huge },
      });
      expect(read('sent.md').length).toBeLessThan(65536);
      expect(read('sent.md').match(/Output truncated/g)).toHaveLength(3);
    });
  });
});
