// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Il ruleset di main versionato (ADR 0010 §6): lo stesso file che `gh api` applica su GitHub.
const ruleset = JSON.parse(
  readFileSync(new URL('../.github/rulesets/main.json', import.meta.url), 'utf8'),
);

// Una regola assente fa fallire il test che la chiede, invece di diventare undefined.
const rule = (type) => {
  const found = ruleset.rules.find((r) => r.type === type);
  if (!found) throw new Error(`no "${type}" rule in .github/rulesets/main.json`);
  return found;
};

// L'id 5 del ruolo di repository "Admin" nelle API dei ruleset di GitHub.
const ADMIN_ROLE_ID = 5;
// L'app GitHub Actions: un'altra app non può pubblicare un check con lo stesso nome che lo soddisfi.
const GITHUB_ACTIONS_APP_ID = 15368;
// Il check richiesto è il job `test` di .github/workflows/test.yml.
const REQUIRED_CHECK = 'test';

describe('Ruleset of main', () => {
  it('is an active branch ruleset named main, on main only', () => {
    // Il nome è la chiave con cui docs/agents/main-ruleset.md ritrova il ruleset per riapplicarlo.
    expect(ruleset.name).toBe('main');
    expect(ruleset.target).toBe('branch');
    expect(ruleset.enforcement).toBe('active');
    expect(ruleset.conditions.ref_name).toEqual({ include: ['refs/heads/main'], exclude: [] });
  });

  it('contains exactly the rules of ADR 0010 §6', () => {
    // Lista esatta: anche required_linear_history o required_signatures la farebbero fallire,
    // e restano fuori apposta (le PR degli epic arrivano con un merge commit; firme rinviate).
    expect(ruleset.rules.map((r) => r.type).sort()).toEqual(
      ['deletion', 'non_fast_forward', 'pull_request', 'required_status_checks'],
    );
  });

  it('requires a pull request without a required approval', () => {
    // Un solo maintainer non può approvare la propria PR: un'approvazione obbligatoria bloccherebbe tutto.
    expect(rule('pull_request').parameters).toMatchObject({
      required_approving_review_count: 0,
      require_code_owner_review: false,
      require_last_push_approval: false,
      required_reviewers: [],
      // GitHub lo crea a true se manca: chiederebbe un'approvazione che nessuno può dare.
      require_extra_approval_for_unattributed_changes: false,
    });
  });

  it('allows the merge commit that epic pull requests use', () => {
    expect(rule('pull_request').parameters.allowed_merge_methods).toContain('merge');
  });

  it('requires the test check of GitHub Actions, on a branch up to date with main', () => {
    const { parameters } = rule('required_status_checks');
    expect(parameters.strict_required_status_checks_policy).toBe(true);
    expect(parameters.required_status_checks).toEqual([
      { context: REQUIRED_CHECK, integration_id: GITHUB_ACTIONS_APP_ID },
    ]);
  });

  it('lets only the repository admin bypass it, always', () => {
    // Il bypass tiene in piedi il version bump: i commit docs (con approvazione scritta) e `npm run increment-version*` vanno direttamente su main.
    expect(ruleset.bypass_actors).toEqual([
      { actor_id: ADMIN_ROLE_ID, actor_type: 'RepositoryRole', bypass_mode: 'always' },
    ]);
  });

  it('names the required check after the job of the test workflow', () => {
    const workflow = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');
    expect(workflow).toMatch(new RegExp(`^jobs:\n {2}${REQUIRED_CHECK}:\n`, 'm'));
  });
});
