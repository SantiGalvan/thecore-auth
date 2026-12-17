# Ruleset on `main`

GitHub enforces the trunk flow (AGENTS.md §2.1) with a repository ruleset (ADR 0010 §6). Its source
of truth is [`.github/rulesets/main.json`](../../.github/rulesets/main.json), and
`scripts/mainRuleset.test.js` pins its rules.

| Rule | Why |
|------|-----|
| Pull request required, 0 approvals | one maintainer cannot approve their own PR |
| `test` check of GitHub Actions green, branch up to date with `main` | the job of `.github/workflows/test.yml` |
| No force push, no deletion | `main` is the release line |
| Bypass: repository role **Admin**, always | the version bump goes straight to `main`: its docs commits, pushed with the maintainer's written approval, then `npm run increment-version*`; `publish.yml` unchanged |

Linear history and signed commits are not required: epic PRs land as merge commits, and signing is
postponed (ADR 0010).

The agent works with the admin's token, so the bypass covers its pushes too: AGENTS.md §2.8 keeps
`git push origin main` forbidden for the agent.

## Re-apply after editing the JSON

From the repository folder (`gh` fills in `{owner}/{repo}`): the ruleset is named `main`; look up its id, then replace it with the file:

```bash
id=$(gh api repos/{owner}/{repo}/rulesets --jq '.[] | select(.name=="main") | .id')
gh api -X PUT "repos/{owner}/{repo}/rulesets/$id" --input .github/rulesets/main.json
```

With no ruleset named `main` (a new repository), create it:
`gh api -X POST repos/{owner}/{repo}/rulesets --input .github/rulesets/main.json`.

Keep every parameter GitHub returns written in the file, defaults included: a parameter missing from
the file gets GitHub's default, and `require_extra_approval_for_unattributed_changes` defaults to
`true`.

## Check

1. **Live matches the file**: the read-back equals the file on `name`, `target`, `enforcement`,
   `conditions`, `bypass_actors` and `rules`:

   ```bash
   gh api "repos/{owner}/{repo}/rulesets/$id" \
     --jq '{name,target,enforcement,conditions,bypass_actors,rules}' > /tmp/live.json
   node -e 'const s=o=>JSON.stringify(o,(k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);
     const f=require("./.github/rulesets/main.json");
     console.log(s(require("/tmp/live.json"))===s({name:f.name,target:f.target,enforcement:f.enforcement,conditions:f.conditions,bypass_actors:f.bypass_actors,rules:f.rules}))'
   ```

   Done when it prints `true`.
2. **A non-admin is refused**: `gh api repos/{owner}/{repo}/rules/branches/main --jq
   '[.[].type]'` lists `deletion`, `non_fast_forward`, `pull_request`, `required_status_checks`,
   and `gh api "repos/{owner}/{repo}/rulesets/$id" --jq .bypass_actors` holds only the
   Admin role (`actor_id` 5). This reads the configuration; it does not try a push.
3. **The admin bump still works**: `gh api "repos/{owner}/{repo}/rulesets/$id" --jq
   .current_user_can_bypass`, run with the admin's account, prints `always`. The real proof is the
   next `npm run increment-version*`.
