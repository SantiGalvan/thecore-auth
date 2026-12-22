# Dependabot pull requests

Every Monday Dependabot opens pull requests toward `main` (`.github/dependabot.yml`): one for the
`runtime` group (production minor + patch), one for the `dev` group (development minor + patch),
one per npm major update, and one for the `github-actions` group (every GitHub Action version
update, majors included; a security update still comes in a PR of its own). Classify each PR before
touching it.

The `github-actions` PR is classified as a whole, **by the highest bump it contains**: one major
among its updates makes the whole PR a major. Read the bump from the version comments in the diff
(`# v7.0.1` → `# v7.1.0`): every `uses:` names a full commit SHA (ADR 0007, decision 8).

## Classify

| The PR | Class |
|--------|-------|
| npm minor or patch updates, and `npm test`, `npm run lint`, `npm run licence-check` pass on it unchanged | `trivial` (AGENTS.md §1.0): propose it, the maintainer confirms |
| A `github-actions` PR whose highest bump is minor or patch, with the PR's CI checks green | `trivial`, as above |
| An npm major update, or a `github-actions` PR with at least one major | Full workflow, Steps 1–5, as in **A major Dependabot PR** |
| Any update that needs a change beyond the version bump: code in `src/`, a test, config, a lint fix | Full workflow, Steps 1–5 |
| A licence check failure | Full workflow: a new licence changes `licence-policy.json` or rejects the update |

Full workflow: give the maintainer "Run `/grill-with-docs`" ready to paste and stop.

## A trivial Dependabot PR

Trivial means no grilling and no new test; it is still tracked. The Dependabot PR stands in for the
feature branch and the draft PR of AGENTS.md §2.1–§2.3 and §2.7: its branch name, its target
(`main`) and its ready state stay as Dependabot opened them. Done when the PR carries the changelog
and links the issue and the Odoo task:

1. **Tracking**: a GitHub Issue labelled `chore` and an Odoo main task through `odoo-tracker`
   (AGENTS.md §2.5, §2.6); no subtask.
2. **Branch**: `gh pr checkout <PR>`. When `main` moves, merge `origin/main` into the branch: a
   rebase would need a forced push (§2.8).
3. **Verification**: `npm ci`, then `npm test`, `npm run lint`, `npm run licence-check` green. A
   red result escalates (see **Classify**).
4. **Changelog** (§2.9): `npm run changelog -- "<Title>" --issue N --odoo N` on that branch, commit,
   push. From this commit on, the branch carries work of ours: leave the PR to the maintainer
   rather than commenting `@dependabot rebase` or `@dependabot recreate`, which force-push
   Dependabot's own commit over it.
5. **PR**: add `Closes #<issue>` and the Odoo link to the description (`gh pr edit <PR>`), return
   the URL to the maintainer, and stop. Merging stays the maintainer's.

## A major Dependabot PR

A major goes through the full workflow; the bump itself is redone on a branch of ours, and the
Dependabot PR is only the signal. Done when every Dependabot PR the spec covers is closed as
superseded, each with a link to the ticket PR that replaces it.

1. **Grilling**: the full workflow above. Majors that are open together can join one spec: the
   grilling decides the grouping and the order (a plugin that needs the new toolchain lands after
   it). `/to-spec` → `/to-tickets` gives one ticket per npm major and a single ticket for a
   `github-actions` PR, covering every bump in it, minors too; the spec runs as an epic
   (`docs/agents/epic-flow.md`). A spec with a single ticket follows the trunk flow instead
   (AGENTS.md §2.3, §2.7): read `main` wherever the steps below say the epic.
2. **Tracking**: the spec issue and one issue per ticket come from `/to-tickets`; `odoo-tracker`
   creates the Odoo main task for the spec and one subtask per ticket (AGENTS.md §2.5, §2.6). List
   the Dependabot PRs each ticket supersedes in the epic PR description.
3. **Bump on the ticket branch**: cut the branch as `epic-flow.md` says, then redo the bump there
   with `npx -y npm@11 install <pkg>@<version>` (`-D` for a devDependency), or, for a GitHub
   Action, write the commit SHA of the official release tag and its full version in the comment
   (`gh api repos/<owner>/<repo>/commits/vX.Y.Z -q .sha`) in every workflow that uses it. npm
   11 keeps the `libc` fields Dependabot writes in `package-lock.json`;
   `git diff --stat -- package-lock.json` shows only the bump. The Dependabot PR keeps its branch and
   its `main` target untouched: Dependabot force-pushes its branch on every rebase, which would wipe
   commits of ours, so its PR is never retargeted to the epic or built on.
   When the grilling drops the package instead of bumping it, the ticket removes it and supersedes
   the PR all the same.
4. **Changelog** (§2.9): the version an epic ticket's entry goes under is in
   `docs/agents/changelog.md`.
5. **Close the Dependabot PR** once the ticket PR is open, linking it:

   ```bash
   gh pr close <PR> --comment "Superseded by #<ticket PR> (ticket #<ticket> of epic #<spec>): \
   the bump was redone on the ticket branch."
   ```

   For a dropped package, say so in the comment ("this bump no longer applies"). Dependabot then
   skips that version; a later release of the package opens a new PR, which is classified again.
