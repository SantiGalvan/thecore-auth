# Epic flow

The git flow for a spec that `/to-tickets` split into more than one ticket. Single-issue changes keep
the trunk flow of AGENTS.md §2.3 and §2.7.

An **epic** is a long-lived branch `epic/<short-description-kebab-case>` cut from `main`. Every
ticket of the spec lands in the epic; the epic lands in `main` once, through the maintainer.

## Opening the epic (end of `/to-tickets`)

Right after the tickets are published:

1. `git fetch origin main`, then `git switch --no-track -c epic/<description> origin/main` and
   `git push -u origin epic/<description>`.
2. Open a **draft** PR epic → `main` (`gh pr create --base main --head epic/<description> --draft`).
   Description: `Closes #<spec>`, a checklist with one `- [ ] #<ticket> <title>` line per ticket,
   and the link to the Odoo main task.

Done when the epic branch exists on `origin` and its draft PR is open.

## Per ticket (`/implement` session)

1. **Sync the epic with `main`**: switch to the epic, `git pull`, `git merge origin/main` after
   `git fetch origin main`, `git push`. Conflicts go through `resolving-merge-conflicts`; when one
   needs a judgement call rather than a mechanical merge, stop and ask the maintainer.
2. **Cut the ticket branch from the epic**: `git switch --no-track -c <type>/<description>
   epic/<description>` (naming as §2.2).
3. Implement, with atomic commits (§2.3 step 1) and the changelog entry for this ticket (§2.9).
4. **Rebase on the epic** before pushing: `git fetch origin && git rebase origin/epic/<description>`.
5. Push and open a ready (non-draft) PR toward the epic: `gh pr create --base epic/<description>`.
   Description: `Part of #<spec>`, `Resolves #<ticket>`, Odoo task/subtask links.
6. **Merge gate.** Run `npm test`, `npm run lint`, the coverage script (once it exists), and
   `/code-review`; paste their outcome into the PR description. The gate is green when all four
   pass and the review leaves no finding to fix.
   - Green → step 7.
   - Anything red → leave the PR open, report what failed to the maintainer, and stop.
7. **Merge into the epic**: `gh pr merge <PR> --merge --delete-branch`.
8. **Close the ticket**:
   - `gh issue close <ticket> --comment "Merged into epic/<description> via #<PR>"` (`Closes` keywords
     act only on PRs merged into `main`, so the close is manual);
   - ask `odoo-tracker` to close the ticket's subtask;
   - tick the ticket's line in the epic PR checklist (`gh pr edit`).
9. **Last ticket of the epic**: mark the epic PR ready (`gh pr ready <epic PR>`), tell the maintainer
   the epic is ready to merge, and stop.

The agent merges only ticket PRs into the epic. The merge epic → `main` is always the maintainer's.

## After the maintainer merges the epic

The Odoo main task of the spec closes, and its Release subtask is created, only once the epic PR is
merged into `main`: the commit in the Release subtask is that merge commit on `main`. This happens
when the maintainer says the epic is merged, or through the merged-epic check that `odoo-tracker`
runs at the first Odoo operation of each session (`docs/agents/release-tracking.md`).

## CI

`.github/workflows/test.yml` runs on PRs toward `main` only, so the epic PR is the one CI run of an
epic; ticket PRs rely on the merge gate above.
