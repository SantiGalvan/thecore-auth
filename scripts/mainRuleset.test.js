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

describe('Ruleset of main', () => {
  it('is an active branch ruleset on main only', () => {
    expect(ruleset.target).toBe('branch');
    expect(ruleset.enforcement).toBe('active');
    expect(ruleset.conditions.ref_name).toEqual({ include: ['refs/heads/main'], exclude: [] });
  });

  it('contains exactly the rules of ADR 0010 §6', () => {
    expect(ruleset.rules.map((r) => r.type).sort()).toEqual(
      ['deletion', 'non_fast_forward', 'pull_request', 'required_status_checks'].sort(),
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
    // integration_id 15368 = GitHub Actions: un'altra app non può pubblicare un check "test" che lo soddisfi.
    expect(parameters.required_status_checks).toEqual([{ context: 'test', integration_id: 15368 }]);
  });

  it('does not require linear history or signed commits', () => {
    // Le PR degli epic arrivano con un merge commit; le firme sono rinviate (ADR 0010, opzioni).
    const types = ruleset.rules.map((r) => r.type);
    expect(types).not.toContain('required_linear_history');
    expect(types).not.toContain('required_signatures');
  });

  it('lets only the repository admin bypass it, always', () => {
    // Il bypass tiene in piedi `npm run increment-version*`, che pusha il bump direttamente su main.
    expect(ruleset.bypass_actors).toEqual([
      { actor_id: ADMIN_ROLE_ID, actor_type: 'RepositoryRole', bypass_mode: 'always' },
    ]);
  });

  it('names the required check after the job of the test workflow', () => {
    const workflow = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');
    expect(workflow).toMatch(/^jobs:\n {2}test:\n/m);
  });
});
