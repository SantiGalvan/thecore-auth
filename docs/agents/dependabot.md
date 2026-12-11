# Dependabot pull requests

Every Monday Dependabot opens pull requests toward `main` (`.github/dependabot.yml`): one for the
`runtime` group (production minor + patch), one for the `dev` group (development minor + patch),
one per major update, and the GitHub Actions updates. Classify each PR before touching it.

## Classify

| The PR | Class |
|--------|-------|
| Minor or patch updates only, and `npm test`, `npm run lint`, `npm run licence-check` pass on it unchanged | `trivial` (AGENTS.md §1.0): propose it, the maintainer confirms |
| A major update (npm or GitHub Actions) | Full workflow, Steps 1–5 |
| Any update that needs a change beyond the version bump: code in `src/`, a test, config, a lint fix | Full workflow, Steps 1–5 |
| A licence check failure | Full workflow: a new licence changes `licence-policy.json` or rejects the update |

Full workflow: give the maintainer "Run `/grill-with-docs`" ready to paste and stop. The
`ua-parser-js` major never arrives: it is ignored, because 2.x is AGPL-3.0-or-later (#276).

## A trivial Dependabot PR

Trivial means no grilling and no new test; it is still tracked. Done when the PR carries the
changelog and links the issue and the Odoo task:

1. **Tracking**: a GitHub Issue labelled `chore` and an Odoo main task through `odoo-tracker`
   (AGENTS.md §2.5, §2.6); no subtask.
2. **Branch**: work on the Dependabot branch (`gh pr checkout <PR>`); it stands in for the feature
   branch of §2.1, and the PR already targets `main`. When `main` moves, merge `origin/main` into
   the branch: a rebase would need a forced push (§2.8).
3. **Verification**: `npm ci`, then `npm test`, `npm run lint`, `npm run licence-check` green. A
   red result escalates (see **Classify**).
4. **Changelog** (§2.9): `npm run changelog -- "<Title>" --issue N --odoo N` on that branch, commit,
   push.
5. **PR**: add `Closes #<issue>` and the Odoo link to the description (`gh pr edit <PR>`), return
   the URL to the maintainer, and stop. Merging stays the maintainer's.
