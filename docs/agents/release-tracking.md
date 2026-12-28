# Odoo Project: sprint task & release tracking

This repo tracks sprint work and releases in **Odoo Project**, project **"Sviluppo Sprint"**, via
the [Odooly](https://pypi.org/project/odooly/) CLI running inside the devcontainer. Odoo tasks are
**in addition to** GitHub Issues (`docs/agents/issue-tracker.md`), not a replacement — every
implementation needs both.

Odoo replaced Asana for this project (see `AGENTS.md` git history before this change if you need
the old workflow). Tracking starts from the date this doc was introduced — there is no backfill of
past issues or releases.

## Prerequisites

`~/.odooly/odooly.ini` must exist on the host and be mounted read-only into the devcontainer (see
README.md "Dev container"). **Never** print this file's contents, never ask the user to paste the
API key, never write it anywhere in the container or the repo. If the file is missing: stop and
tell the user to create it on the host and run "Dev Containers: Rebuild Container" — do not attempt
to work around it.

Run snippets with:

```
odooly -c ~/.odooly/odooly.ini --env labs <<'PY'
print(env.user.name)
PY
```

## Resolving the project and current sprint

Never hardcode the project id or a sprint column id, and never ask the user for them — look both up
every session.

```python
env['project.project'].search_read([('name', 'ilike', 'Sviluppo Sprint')], ['name'])
```

Read its stages (`project.task.type` with `project_ids` containing the project id) and confirm the
sprint columns follow `Sprint DD Mmm-DD Mmm YYYY` or `Sprint DD-DD Mmm YYYY` (3-letter Italian
months: Gen, Feb, Mar, Apr, Mag, Giu, Lug, Ago, Set, Ott, Nov, Dic). If the format differs, stop and
report it rather than guessing — `sprint_range()` below will need adjusting.

Also check whether the project contains tasks from other apps (different name prefixes) and report
that too — relevant because every write below is scoped to `THECORE-AUTH: ` tasks only.

```python
import re, datetime
PROJECT_ID = <looked up above>
PREFIX = 'THECORE-AUTH: '
Task = env['project.task']

MONTHS = {'Gen':1,'Feb':2,'Mar':3,'Apr':4,'Mag':5,'Giu':6,'Lug':7,'Ago':8,'Set':9,'Ott':10,'Nov':11,'Dic':12}
def sprint_range(name):
    m = re.match(r'Sprint\s+(\d+)\s*(\w{3})?\s*(\d{4})?\s*-\s*(\d+)\s*(\w{3})\s*(\d{4})', name)
    if not m: return None
    d1, m1, y1, d2, m2, y2 = m.groups()
    end = datetime.date(int(y2), MONTHS[m2], int(d2))
    start = datetime.date(int(y1 or y2), MONTHS[m1 or m2], int(d1))
    if start > end: start = start.replace(year=start.year - 1)
    return start, end

today = datetime.date.today()
stages = env['project.task.type'].search_read([('project_ids', 'in', [PROJECT_ID])], ['name'])
current = [s for s in stages if s['name'].startswith('Sprint ')
           and (r := sprint_range(s['name'])) and r[0] <= today <= r[1]]
# empty list: stop and warn, never fall back to Backlog
STAGE = current[0]['id']
```

## Issue tracking (sprint tasks)

- **Main task**: one per implementation, Italian name `THECORE-AUTH: <descrizione semplice>`, no
  Conventional Commits prefix (`THECORE-AUTH: Aggiunta esportazione CSV`, not
  `feat(export): add CSV`).
- **Subtasks**: mirror the full hierarchy produced by `/to-spec` and `/to-tickets`, recursively, no
  depth limit (`parent_id` = the parent subtask's id). Same `THECORE-AUTH: ` prefix.
- **Language**: names, descriptions, and comments always in Italian (internal team-tracking tool,
  independent of the English-only rule in AGENTS.md §4).
- **Assignee**: always the authenticated Odooly user — `user_ids: [(4, env.uid)]`.
- **Column**: always the current sprint's column (the one whose range contains today; ignore any
  `Impediments …` columns). Never `Backlog`. If no sprint column covers today: stop and warn.
- **No duplicates**: search for a task with the same name before creating one.
- **Lifecycle**: before starting, create the main task + one subtask per issue. During work, close
  each subtask (`state = '1_done'`) as its issue finishes. Once every subtask is closed, close the
  main task and create the release-tracking subtask pair (below).
- **Epic main tasks** (multi-ticket spec, `docs/agents/epic-flow.md`): the main task's description
  links the epic PR (add the link when the epic PR is opened). Subtasks close as their tickets merge
  into the epic; the main task stays open, even with every subtask closed, until the epic PR is
  merged into `main`. Then close it and create its Release subtask with the epic branch, the merge
  commit on `main`, and the epic PR link. Triggers: the maintainer says the epic is merged, or the
  merged-epic check below.
- **`trivial` changes** (AGENTS.md §1.0): main task only, no mirroring subtask — the GitHub issue
  is tracked by the main task itself. Close it as its issue finishes, then create the
  release-tracking subtask pair (below), same as any main task.
- **Mandatory traceability**: every non-`trivial` code change, however small, gets a subtask.
  Before ending a session, check every changed file and create any missing task or subtask.
- Only touch tasks whose name starts with `THECORE-AUTH: ` — never other prefixes sharing this
  project.
- Link the main Odoo task and its subtasks in the PR/MR description.

```python
# create() returns a list: take [0]
main = Task.create({'name': f'{PREFIX}Descrizione', 'project_id': PROJECT_ID, 'stage_id': STAGE,
                    'user_ids': [(4, env.uid)], 'description': '<p>Descrizione in italiano.</p>'})[0]
# parent_id must be an int, never a list
sub = Task.create({'name': f'{PREFIX}Sotto-task', 'parent_id': main.id, 'project_id': PROJECT_ID,
                   'stage_id': STAGE, 'user_ids': [(4, env.uid)]})[0]
Task.browse(sub.id).write({'state': '1_done'})   # or '1_canceled'

# Plain-text comment (HTML body gets escaped by message_post)
msg_id = Task.browse(main.id).message_post(body='Rilasciato con X.Y.Z',
                                           message_type='comment', subtype_xmlid='mail.mt_comment')
# HTML comment: post, then overwrite the returned message's body
env['mail.message'].browse(msg_id).write({'body': '<p>Elenco: <code>…</code></p>'})

# Open tasks for this repo
Task.search_read([('project_id', '=', PROJECT_ID), ('name', '=like', f'{PREFIX}%'),
                  ('is_closed', '=', False)], ['name', 'stage_id', 'parent_id'])
```

## Release tracking

This repo is an **npm library**, not a deployed app — there is no separate "Labs" deployment
environment and no per-client release branch. Mapping from the original (planner app) model:

| Planner app concept | This repo |
|---|---|
| "Labs" deployed environment | an **npm-published version** of `thecore-auth` |
| Per-client release branch | **none** — the `increment-version` scripts push the version bump commit directly to `main` (AGENTS.md §5), through the admin bypass of the ruleset on `main` (`docs/agents/main-ruleset.md`) |
| "Merged to Labs" check | the subtask's commit is an **ancestor of `origin/main`** |
| `Labs X.Y.Z` container | `THECORE-AUTH: Release X.Y.Z` container |
| Client containers (e.g. IMAS) | **not used for now** — no consuming app has asked for one. If one is needed later, model it the same way as the Release container below, under a container named `THECORE-AUTH: <client> – prossimo rilascio` |

- **Container** (top-level task, recognized only by exact name): `THECORE-AUTH: Release X.Y.Z` where
  `X.Y.Z` is the **next version**: the current `package.json` patch + 1, or the next minor as soon as
  one change that makes a minor (step 0 of [Version bump](#version-bump)) reaches `main` or its epic.
  At that moment rename the open container. At most one open Release container at a time. A task containing only the word
  "Release" is not a container — match the full `THECORE-AUTH: Release <semver>` pattern. The name
  deliberately avoids "Labs": nothing in this repo is deployed to a Labs environment, it ships as an
  npm version. Containers named `THECORE-AUTH: Labs X.Y.Z` are a legacy name — rename any open one to
  `Release` instead of creating a duplicate.
- **On closing a main task**: create one subtask with the same name under the open Release container.
  (No client containers exist yet, so there is no client-side twin or `depend_on_ids` to set up —
  revisit this once a client container is introduced.) HTML description: link to the main task,
  branch name, latest commit SHA, MR/PR link (or "not opened yet"), one-line summary. Without a
  branch and a commit, don't create the subtask — warn instead. If no Release container is open, create
  one first.
- **On version bump**: see [Version bump](#version-bump) below.
- **"La versione X.Y.Z è andata a `<cliente>`"**: only relevant once client containers exist (none
  today). If this comes up, `THECORE-AUTH: Release X.Y.Z` must exist and be closed first, or stop.
- **Never auto-cancel**: `1_canceled` (with a comment) only when the user says the change was
  abandoned.
- **Columns**: no new columns. Containers live in the current sprint column, pinned to the top
  (`priority = '1'`, `sequence = 0`); their subtasks share that column, unstarred. On the first Odoo
  operation of a session, move any open containers and their open subtasks into the current sprint
  column if needed, restore the star and `sequence = 0`, and report it in one line. If the new
  sprint column doesn't exist yet, move nothing and warn. Closed containers stay where they are.
- **Merged-epic check**: on the same first Odoo operation of a session, for every open main task
  whose description links an epic PR, run `gh pr view <url> --json state,mergeCommit`. `MERGED` →
  close the main task and create its Release subtask with `mergeCommit.oid` as the commit, then
  report it in one line. Any other state → leave it open.

```python
VERSION = r'\d+\.\d+\.\d+'
top = Task.search_read([('project_id', '=', PROJECT_ID), ('is_closed', '=', False),
                        ('parent_id', '=', False), ('name', '=like', f'{PREFIX}%')], ['name', 'stage_id'])
releases = [t for t in top if re.fullmatch(re.escape(PREFIX) + r'Release ' + VERSION, t['name'])]

# Container
c = Task.create({'name': f'{PREFIX}Release X.Y.Z', 'project_id': PROJECT_ID, 'stage_id': STAGE,
                 'user_ids': [(4, env.uid)], 'priority': '1', 'sequence': 0,
                 'description': '<p>Implementazioni che usciranno con la release X.Y.Z.</p>'})[0]

# Subtask on closing a main task
desc = ('<p>Task: <a href="https://odoo.labs.bancolini.com/odoo/project.task/<MAIN_ID>">#<MAIN_ID></a><br/>'
        'Branch: <code><branch></code><br/>Commit: <code><sha></code><br/>MR: <url></p><p><riepilogo></p>')
Task.create({'name': '<nome task principale>', 'project_id': PROJECT_ID, 'stage_id': STAGE,
            'user_ids': [(4, env.uid)], 'description': desc, 'parent_id': <RELEASE_ID>})
```

## Version bump

Only when the user asks for it (AGENTS.md §5). Follow these steps in order: every docs commit
reaches `main` before the bump, the bump is the last commit of the release, and the version is
released only when the maintainer approves it on npm.

0. **Propose the version X.Y.Z** (ADR 0009); release notes, version numbers and the container name
   all use it. Classify every change since the last tag (`git log vA.B.C..origin/main`); the highest
   type wins:
   - **patch**: fixes, security included, and documentation or internal tooling.
   - **minor**: something added to the public API (`CONTEXT.md`), a deprecation (ADR 0009 §3), a
     visible change of a default look or behavior, or a raised floor.
   - **major**: something in the public API removed or changed. Advise it when it is due; the
     maintainer alone decides it.

   Open the bump by giving the maintainer the proposed number and the changes that drive it. Done when
   the maintainer has agreed on the number.
1. **Release notes**: add a `## [X.Y.Z] — YYYY-MM-DD` heading at the top of
   `docs/en/releases/RELEASES.md`, summarize what changed in plain language, and link the relevant
   `docs/en/changelog/` entries. Translate it into `docs/it/releases/RELEASES.md` (no Spanish).
2. **Reconcile the open Release container**:
   1. `git fetch origin`
   2. For every open Release subtask, it's released if its commit is an ancestor of `origin/main`.
      (There is no separate release branch to check against — `main` **is** the release line here.)
   3. Released → comment `Rilasciato con X.Y.Z` and close it.
   4. Not released → move it (`parent_id`) into the next version's container, creating that
      container now if needed, and tell the user.
3. **AGENTS.md translations**: run the `translator` subagent twice, `AGENTS.md` →
   `docs/it/AGENTS.md` (Italian) and `AGENTS.md` → `docs/es/AGENTS.md` (Spanish). Relay its
   terminology doubts to the user.
4. **Version number and quality metrics**: run `npm ci`, so the size is measured on the
   lockfile's versions, then `npm run readme-metrics -- X.Y.Z`. It runs the tests
   with coverage and the size check, then writes the version and the metrics table in `README.md`,
   `DOCUMENTATION_IT.md`, and `DOCUMENTATION_ES.md`. If a measurement fails it changes none of them:
   fix the cause and run it again, never write the numbers by hand. For a version published by hand
   in an emergency (ADR 0017), which has no provenance, delete the provenance row from the three files
   after running it.
5. **Commit and push the docs to `main`**, as two commits:
   - `docs(agents): sync the Italian and Spanish AGENTS.md translations` (step 3)
   - `docs(release): add the X.Y.Z release notes and version number` (steps 1 and 4)

   Skip the first commit when step 3 left both translations unchanged.

   `git push origin main` needs the maintainer's written approval (AGENTS.md §2.8): ask for it at
   every bump, naming the commits you will push.
6. **Bump**: first, on `main` and after `git fetch origin`, check that `git status --short` and
   `git log origin/main..main` both print nothing, so the docs are already on `origin/main` and the
   version commit lands on `main`. Then the script for the type of step 0 makes
   the version commit and pushes it to `main`, which only the repository admin can do without a PR
   (`docs/agents/main-ruleset.md`), so the admin runs it:
   - `npm run increment-version`: patch.
   - `npm run increment-version:minor`: minor.
   - `npm run increment-version:major`: major. It prints the current and the next version and asks
     `y/n`: the maintainer answers, so run it in their terminal or have them run it; any answer but
     `y` stops it before `npm version`.
7. **Approval on npm** (ADR 0017): the push starts `publish.yml`, whose stage job uploads a staged
   version nobody can install yet. The maintainer compares version, commit and integrity (or shasum)
   with the job summary of the stage job, then approves with 2FA on npmjs.com (package page, Staged
   Packages tab). Give them the link to the run, and stop: approving is always theirs.
   - Before giving them the link, once the stage job is green, compare the docs with the evidence in the
     draft Release, on `main` with a clean working tree. npm emails the maintainer at the staging: ask
     them to wait for the result before approving.

     ```bash
     dir=$(mktemp -d)
     gh release download vX.Y.Z -p '*-junit.xml' -p '*-coverage-summary.json' -D "$dir"
     npm run readme-metrics -- --check X.Y.Z --junit "$dir"/*-junit.xml --coverage "$dir"/*-coverage-summary.json
     ```

     On a mismatch the README would stay wrong on npm. Tell the maintainer to reject the version on npm,
     cancel the run and delete the draft of its Release; then find the cause and start again from step 0
     with the next patch, since npm does not document whether a rejected number can be staged again
     (ADR 0017). The size is not compared, because it is not release evidence.
   - The release job waits 30 minutes, then fails. After a late approval the maintainer chooses
     "Re-run failed jobs" on that run, or, when GitHub no longer allows it (30 days), starts
     `publish.yml` by hand on `main`.
   - To give the version up: reject it on npm, then delete the draft of its Release.

   Done when `npm view thecore-auth@X.Y.Z version` prints X.Y.Z and
   `gh release view vX.Y.Z --json isDraft` says `false`.
8. **Close the container**, only after step 7: rename it to X.Y.Z if it carries another version, comment the final list of what shipped,
   and close it.

## Known Odooly pitfalls

- `create()` returns a list — take `[0]`; `parent_id` must be an int, never a list.
- `message_post` escapes HTML — post plain text, or write `body` on the returned `mail.message`.
- Task URL: `https://odoo.labs.bancolini.com/odoo/project.task/<id>`.
