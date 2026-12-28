# Changelog entries

Every push carries a changelog entry (AGENTS.md §2.9). Generate it, don't hand-write the
boilerplate:

```bash
npm run changelog -- "<Title>" --issue 55 --odoo 6420 --odoo 6423
```

It creates the three files below (date = today, version from `package.json`, branch from git),
fills **Branch & Version**, fills **Tracking** from `--issue`/`--odoo` (both repeatable; without
them the placeholder stays), and indexes the entry with the title as its description. The IT title
is `TODO` — translate it with the rest. If either entry file already exists, it fails and writes
nothing. Then write the remaining sections by hand and translate them into the IT file. The
template it uses is the block under **Template** below, so edit it there.

Three files, all in the same commit:

1. `docs/en/changelog/YYYY-MM-DD-X.Y.Z-<branch-name>.md` — the English entry. `X.Y.Z` is the
   current `package.json` version at push time — always a real version number, never a
   placeholder like `unreleased`. `<branch-name>` replaces the `/` with `-`
   (`docs/foo-bar` → `docs-foo-bar`).
   A ticket of an epic (`epic-flow.md`) uses instead the version that will ship the epic: the
   number of the open Release container, or the one it would have when none is open
   (`release-tracking.md` §"Release tracking"). When a ticket turns that number into a minor, rename
   the epic's earlier entries too.
   `npm run changelog` writes the current version, so change it to the next one in both
   filenames, in **Branch & Version**, and in the `CHANGELOG.md` heading.
2. `docs/it/changelog/` — the Italian translation, same filename. No Spanish: changelogs are
   internal engineering notes (AGENTS.md §4).
3. `CHANGELOG.md` — one index line under the heading for that version (create the heading if
   missing, newest version first):

   ```markdown
   - [branch-name](docs/en/changelog/YYYY-MM-DD-X.Y.Z-branch-name.md) — one-line description
   ```

<!-- scripts/changelog.js reads the block below: keep the "## Template" heading and the
     markdown fence, or `npm run changelog` stops finding it. -->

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
