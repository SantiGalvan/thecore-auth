# Changelog entries

Every push carries a changelog entry (AGENTS.md §2.9). Three files, all in the same commit:

1. `docs/en/changelog/YYYY-MM-DD-X.Y.Z-<branch-name>.md` — the English entry. `X.Y.Z` is the
   current `package.json` version at push time — always a real version number, never a
   placeholder like `unreleased`. `<branch-name>` replaces the `/` with `-`
   (`docs/foo-bar` → `docs-foo-bar`).
2. `docs/it/changelog/` — the Italian translation, same filename. No Spanish: changelogs are
   internal engineering notes (AGENTS.md §4).
3. `CHANGELOG.md` — one index line under the heading for that version (create the heading if
   missing, newest version first):

   ```markdown
   - [branch-name](docs/en/changelog/YYYY-MM-DD-X.Y.Z-branch-name.md) — one-line description
   ```

## Template

```markdown
# <Descriptive title of the change>

## Context
Why this work was done — bug report, user request, or decision reached in a grilling session.

## Tracking
Link to the GitHub Issue(s) and the main Odoo task/subtasks.

## Branch & Version
- **Branch:** `<branch-name>`
- **Version:** `X.Y.Z`

## Files Changed
| File | Change |
|------|--------|
| `path/to/file.jsx` | One-line description of what changed in this file |

## Technical Changes
Key snippets of the final code with a comment explaining the why, not the what.

## Motivation
The reasoning behind the chosen solution — why this approach and not another.
```
