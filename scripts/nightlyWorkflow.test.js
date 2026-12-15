// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Il workflow si legge come testo, come in publishWorkflow.test.js: niente parser YAML solo per questo.
// Il ciclo di vita dell'issue (apre, aggiorna, chiude) non ha test vitest: si verifica con run reali (#285).
const workflow = readFileSync(new URL('../.github/workflows/nightly-supply-chain.yml', import.meta.url), 'utf8');

// Blocco YAML di primo livello `key:` fino alla chiave successiva di primo livello.
const block = (key) => workflow.match(new RegExp(`^${key}:\\n((?: .*\\n|\\n)*)`, 'm'))?.[1] ?? '';

// Gli step del job, ognuno da una riga `- name:` alla successiva, senza le righe di commento.
const steps = workflow
  .replace(/^\s*#.*\n/gm, '')
  .split(/^ {6}- name: /m)
  .slice(1);

// Il primo step che contiene `text`; uno step assente fa fallire il test.
const step = (text) => {
  const found = steps.find((s) => s.includes(text));
  if (!found) throw new Error(`no step containing "${text}" in .github/workflows/nightly-supply-chain.yml`);
  return found;
};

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

  it.each(['npm run --silent audit:runtime', 'npm run --silent licence-check'])(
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
    const issue = step('gh issue list');
    // !cancelled() e non always(): una run annullata non deve aprire o commentare l'issue.
    expect(issue).toMatch(/^\s+if: \$\{\{ !cancelled\(\) \}\}$/m);
    expect(issue).toMatch(/--label "\$LABEL"/);
    expect(issue).toMatch(/LABEL=supply-chain/);
    for (const command of ['gh issue create', 'gh issue comment', 'gh issue close', 'gh label create']) {
      expect(issue).toContain(command);
    }
  });

  it('serialises overlapping runs so they cannot open two issues', () => {
    expect(block('concurrency')).toMatch(/cancel-in-progress: false/);
  });

  it('fails the run after the issue step when a check failed', () => {
    const last = steps.at(-1);
    expect(steps.indexOf(last)).toBeGreaterThan(steps.indexOf(step('gh issue list')));
    expect(last).toMatch(/if: steps\.audit\.outcome != 'success' \|\| steps\.licences\.outcome != 'success'/);
    expect(last).toMatch(/exit 1/);
  });
});
