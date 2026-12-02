# Issue tracker: GitHub

Issues and PRDs for this repo live as GitHub issues at
[github.com/SantiGalvan/thecore-auth](https://github.com/SantiGalvan/thecore-auth). Use the `gh`
CLI for all operations.

This is in addition to the Odoo Project sprint-tracking workflow in AGENTS.md §2.6 — both GitHub
Issues and Odoo tasks are mandatory for every implementation. See `docs/agents/release-tracking.md`
for the Odoo conventions (task naming, hierarchy, release containers).

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --comments`, filtering comments by `jq` and also fetching labels.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`

Infer the repo from `git remote -v` — `gh` does this automatically when run inside a clone.

Note: issue *type* labels (`bug`, `enhancement`, `documentation`, `refactor`, `chore`, per AGENTS.md
§2.5) are separate from the triage *state* labels in `docs/agents/triage-labels.md` — an issue
carries one of each.

## Pull requests as a triage surface

**PRs as a request surface: no.** This is a controlled npm library repo, not an open-source
project fielding drive-by contributions — `/triage` only reads from GitHub Issues, not PRs.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --comments`.
