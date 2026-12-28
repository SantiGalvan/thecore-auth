# AGENTS.md — AI Agent Guide

> **This file is law.** Every agent operating on this repository reads it before any action
> and follows it **without exception**. There are no "special cases" that justify deviations.

> **Versione italiana:** [docs/it/AGENTS.md](docs/it/AGENTS.md) | **Versión española:** [docs/es/AGENTS.md](docs/es/AGENTS.md)

---

## 0. SKILLS

Skills come from Matt Pocock's plugin `skills-for-real-engineers@anthropic-plugin-directory`,
declared in `.claude/settings.json` (`enabledPlugins`) and auto-updated from the Anthropic plugin
directory. The one-time per-repo setup (`/setup-matt-pocock-skills`) is done; its output is below.
If skills are missing, ask the user to check `/plugin`.

Skills split by **who invokes them**:

- **User-only** (`disable-model-invocation: true`, the agent cannot call them): when a step names
  one, stop and give the user the exact command to paste, argument filled in (e.g. "Run
  `/implement #50`"). Continue that step only after the user has run it.

  | Skill | When |
  |-------|------|
  | `/grill-with-docs` | Step 1 of every change: interview, updates `CONTEXT.md` + ADRs |
  | `/grill-me` | Design-only grilling, no codebase |
  | `/to-spec` → `/to-tickets` | Multi-session build: PRD issue, then vertical-slice issues |
  | `/implement` | Execute one issue, fresh session |
  | `/handoff` | Move context to a new session |
  | `/triage` | Incoming external bug/request |
  | `/improve-codebase-architecture` | Spare-time deepening pass |
  | `/wayfinder` | Plan work too large for one session |
  | `/ask-matt` | Unsure which skill fits |

- **Agent-invocable** (Skill tool, `mattpocock-skills:` prefix): `tdd` (every implementation),
  `diagnosing-bugs`, `prototype`, `research`, `domain-modeling`, `codebase-design`, `code-review`
  (always with the prefix: a built-in `/code-review` exists), `resolving-merge-conflicts`, `wizard`,
  `grilling`, `writing-for-agents` (before editing this file or a skill).

### Issue tracker

Issues live in GitHub Issues (github.com/SantiGalvan/thecore-auth), via the `gh` CLI. External PRs are not a triage surface. See `docs/agents/issue-tracker.md`.

### Triage labels

Default label vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`) — distinct from the GitHub issue-type labels in §2.5. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` at repo root (created lazily), ADRs in `docs/en/adr/` (primary) with `docs/it/adr/` as the Italian translation. See `docs/agents/domain.md`.

---

## 1. ENGINEERING WORKFLOW — MANDATORY FOR EVERY CHANGE REQUEST

> ⚠️ **STOP.** Every request to add, modify, or remove **anything** follows the workflow of its
> class (§1.0). The only lighter path is `trivial`, and only once the maintainer confirms it.

### 1.0 Classify the request first

| Type | Scope | Workflow |
|------|-------|----------|
| `code` | `src/`, major dependency bumps, tests | Steps 1–5 |
| `config` | `public/config.json`, `vite.config.js`, `.devcontainer/devcontainer.json` | Steps 1–5 |
| `docs` | `AGENTS.md`, `docs/agents/`, `.claude/skills/`, `.claude/agents/`, `.claude/settings.json` hooks; substantial `README.md`/`DOCUMENTATION_*` changes | Steps 1–5 |
| `trivial` | No observable behavior change: typos, docs wording, comments, formatting, patch/minor dependency bumps | Steps 4 and 4.5 only |

`config` and `docs` get the full workflow because they change runtime behavior or what every future
AI session does — same risk as code.

**`trivial`** — the agent proposes it; the maintainer confirms it before any work starts.

- **Excluded, whatever the size**: logic in `src/`, `public/config.json`, every path in the `docs`
  row. Substantial README changes (new sections, newly documented API) are `docs`.
- **Verification**: no new test, but `npm test` and `npm run lint` pass before push.
- **Escalation**: if the change crosses the boundary mid-work, stop and give the maintainer
  "Run `/grill-with-docs`" ready to paste; work continues on the same branch and issue.
- **Dependabot PRs**: read `docs/agents/dependabot.md` before classifying one — when it is
  `trivial`, what still applies, when it escalates.

### 1.1 Main flow: idea → ship

```
STEP 1 ─ /grill-with-docs (user-only)
          Interview until every open question is resolved; update CONTEXT.md and ADRs inline.

STEP 2 ─ Can everything be settled in conversation?
          NO → /prototype (throwaway) → /handoff → back to STEP 1

STEP 3 ─ Multi-session build? (> 1 issue, > 1 component, estimate > 2h)
          YES → /to-spec → /to-tickets (opens the epic, §2.10), then a NEW session per
                issue running /implement
          NO  → /implement in the same context window

STEP 4 ─ Git workflow (§2): issue + Odoo task, feature branch, atomic commits, draft PR, stop.

STEP 4.5 ─ Changelog (§2.9) — done before every push.

STEP 5 ─ /tdd — red-green-refactor; an issue closes only with a passing test.
```

`trivial` skips STEPS 1–3 and 5 and keeps STEP 4 (issue, Odoo main task, branch, draft PR) and
STEP 4.5 (changelog).

### 1.2 On-ramp: incoming bugs and requests

External bug reports and feature requests go through `/triage` first; only issues marked
`ready-for-agent` enter the main flow at STEP 1.

A **vulnerability** (reported, handed over, or found) goes to a draft security advisory instead
of `/triage` and the public tracker: **read `docs/agents/security-incident.md` before any other
action on it**.

### 1.3 Codebase maintenance

Between tasks: `/improve-codebase-architecture`. Each opportunity it finds re-enters at STEP 1.

### 1.4 Context hygiene rules

- Keep STEPS 1–3 in **one context window** without compacting.
- Every `/implement` starts from a **fresh** context, with PRD + issue as its only input.
- Near ~120k tokens, `/handoff` to a new session. `/compact` only between completed phases.

---

## 2. GIT WORKFLOW — TRUNK-BASED FLOW (MANDATORY)

### 2.1 Rule zero

Every change, however small, lives on a **feature branch** cut from `main` and reaches `main` only
through a draft PR (§2.7); a ticket of a multi-ticket spec reaches `main` through its epic (§2.10).
The version bump is the one exception: its docs commits (release notes, AGENTS.md translations,
version numbers) and the version commit go straight to `main`, the docs with the maintainer's written
approval (`docs/agents/release-tracking.md` §"Version bump"). Check `git branch --show-current`
before touching any file. A GitHub ruleset enforces this on `main`, with an admin bypass for the
version bump: **read `docs/agents/main-ruleset.md` before changing the ruleset or the `test`
workflow's job name**.

### 2.2 Branch naming

`<type>/<short-description-kebab-case>`, type one of `feature/`, `fix/`, `chore/`, `refactor/`,
`docs/`, `test/`, `hotfix/` (urgent production fix, needs human approval).
Example: `fix/autologin-fallback-redirect`.

### 2.3 Workflow step-by-step

1. Stage with `git add -p` (never `git add .`); one commit = one logical change.
2. Before pushing: `git fetch origin main && git rebase origin/main`.
3. `git push -u origin <branch>`, then `gh pr create --base main --draft`.

### 2.4 Conventional Commits — mandatory format

```
<type>(<scope>): <imperative description in English>

types: feat | fix | chore | refactor | docs | test | ci | perf | revert
scope: module or area (e.g. auth, config, modal, login, hooks, deps)
breaking: feat(auth)!: … or a BREAKING CHANGE: footer
```

### 2.5 GitHub Issues — issue and task tracking (MANDATORY)

Every change has a GitHub Issue (see `docs/agents/issue-tracker.md` for `gh` usage), **and** an
Odoo task (§2.6) — both, never one instead of the other.
Until its advisory is published, a vulnerability fix has its draft security advisory in place of
the GitHub Issue (`docs/agents/security-incident.md`).

- **Type label**: `bug`, `enhancement`, `documentation`, `refactor`, or `chore`.
- **Lifecycle**: verify or create the issue before starting; reference it in commits (`#123`);
  close it from the PR description (`Closes #123`).
- **Traceability**: before ending a session, check every change is tracked in both systems and
  create whatever is missing.

### 2.6 Odoo Project — sprint tracking (MANDATORY)

Every GitHub Issue also gets an Odoo task in project **"Sviluppo Sprint"**. **Delegate every Odoo
operation to the `odoo-tracker` subagent**: give it a high-level action ("create main task for issue
#N titled X", "close task #N and create the release subtask with branch/commit/PR") and put the ids
and links it returns in commits, changelog, and PR. The subagent reads the conventions in
`docs/agents/release-tracking.md` itself; open that file only to change them. Core rules, so you
know what to ask for:

- Prefix `THECORE-AUTH: `; touch only tasks with this prefix.
- Main task per implementation + one subtask per GitHub Issue, in Italian, assigned to the
  authenticated Odooly user, in the current sprint column (never Backlog). A `trivial` change gets
  the main task only.
- On closing a main task, also create its subtask under the open `THECORE-AUTH: Release X.Y.Z`
  container. An epic's main task closes only after the maintainer merges the epic into `main`.
- `~/.odooly/odooly.ini` holds credentials: use it only as the `-c` argument, never print, request,
  or copy its contents.

### 2.7 PR rules

- PR toward `main`, opened as a **draft**, with `Closes #<issue>` and links to the Odoo
  task/subtasks in the description.
- After opening it, return the URL to the user and stop. Merging into `main` is always a human
  decision.
- Epic flow (§2.10): a ticket PR targets its epic, opens ready, and the agent merges it once the
  merge gate is green; the epic PR toward `main` follows the rules above.

### 2.8 FORBIDDEN commands (without explicit human approval)

```bash
git push --force
git push --force-with-lease
git reset --hard
git clean -fd
git push origin main
git commit --no-verify
npm publish
```

If you need one of these, explain why to the user and wait for written confirmation.

### 2.9 Changelog entry template (MANDATORY — step 4.5)

Before every push: run `npm run changelog -- "<Title>" --issue N --odoo N` to create the EN + IT
skeletons in `docs/en/changelog/` and `docs/it/changelog/` and the index line in `CHANGELOG.md`, then
write the content sections. **Read `docs/agents/changelog.md` before writing the entry** — it holds
the command, the template, and the naming rules.

### 2.10 Epic flow (multi-ticket specs)

When `/to-tickets` publishes more than one ticket, the spec lives on an **epic** branch
`epic/<short-description-kebab-case>` cut from `main`: each ticket branch is cut from the epic,
rebased on it, and merged into it by the agent behind a merge gate (`npm test`, `npm run lint`,
coverage, `/code-review`). The epic reaches `main` through one draft PR that only the maintainer
merges. **Read `docs/agents/epic-flow.md` when opening an epic or starting a ticket of one** — it
holds the steps, the merge gate, and the issue/Odoo closing rules.

---

## 3. TECH STACK

Major versions only: `package.json` is the source of truth for exact versions.

- **Package type**: npm library (published as `thecore-auth`)
- **Runtime (peer dependencies of the host app)**: React 19, React Router 7
- **Build/dev**: Vite 8 — a devDependency only, it never reaches the host app
- **Toolchain**: Node 26, the current Active LTS (devcontainer and CI; ADR 0015)
- **Styles**: Tailwind CSS v4
- **HTTP client**: Axios
- **Auth**: JWT via `jwt-decode`
- **Notifications**: Sileo (mobile-optimized toast)
- **Device detection**: `ua-parser-js`
- **SVG assets**: `vite-plugin-svgr` (import `.svg` files as React components)
- **Lint**: ESLint 10, flat config (`eslint.config.js`) with the `react-hooks` and `react-refresh`
  plugins
- **Tests**: Vitest 5 + jsdom 31 + React Testing Library + `user-event`. **Read
  `docs/agents/testing.md` before writing or changing any test** — seams, layout, bug recording,
  coverage exclusions, isolation traps.

## Project structure

Look up the layout with `ls`; the conventions it does not reveal:

- `src/index.js` is the package entry point — **every** public export is declared there.
- `src/contexts/<name>/` holds a provider + `use<Name>` hook pair.
- `src/hooks/visibility/useUserActivity` is internal — not exported.
- `src/components/SPOT RFID/` has a space in its name — quote the path.
- `dist/` is build output — never edit it by hand. `package-lock.json` changes only through npm.
- `public/config.json` is dev/test runtime config for the demo app — not shipped in the npm package.
- `docs/en/` is the primary reference (components, contexts, hooks, pages, utils, `adr/`,
  `changelog/`, `releases/`); `docs/it/` mirrors all of it; `docs/es/` mirrors only the reference
  docs (§4).

### React conventions

- **One component per file**, filename = component name (`ModalHeader.jsx` → `export default ModalHeader`).
- Functional components + hooks only. PascalCase components, camelCase `useXxx` hooks.
- Tests exercise user behavior, not internals. Every non-trivial component with props has a test.

### Package exports rule

A new public symbol in `src/index.js` ships together with its documentation in `README.md`,
`DOCUMENTATION_IT.md`, and `DOCUMENTATION_ES.md`.

### Secrets and configuration

Commit only placeholder values: never real credentials, API keys, private certificates, `.env`
values, or `backendToken` values. The `.githooks/pre-commit` hook blocks the common formats on every
commit; mark a confirmed false positive with `secret-check: allow` on that line.

---

## 4. LANGUAGE RULES (MANDATORY)

**English** for code (identifiers, files, folders), commit messages, and PRs. Exceptions: end-user
UI strings required in a specific language, and Odoo task names/descriptions/comments (always
Italian, §2.6).

**Italian** for code comments, in every file of the repository (source, tests, scripts, hooks,
config, CI and deploy templates):

- Technical terms and identifiers stay in English inside the Italian sentence ("Rinnova il token
  quando l'interceptor riceve un 401").
- Tool directives (`eslint-disable…`, `v8 ignore…`, `secret-check: allow`) keep their keyword
  unchanged; only the explanation is Italian.
- URLs, license headers, and third-party snippets stay as they are.

**Markdown translations** — public-facing docs are trilingual; internal process docs are EN+IT only:

| Primary (English) | Italian | Spanish |
|---|---|---|
| `AGENTS.md` | `docs/it/AGENTS.md` *(synced at version bump)* | `docs/es/AGENTS.md` *(synced at version bump)* |
| `README.md` | `DOCUMENTATION_IT.md` | `DOCUMENTATION_ES.md` |
| `SECURITY.md` | `docs/it/SECURITY.md` | `docs/es/SECURITY.md` |
| `docs/en/**` (component/hook/context reference, `security/`) | `docs/it/**` | `docs/es/**` |
| `docs/en/adr/*.md` | `docs/it/adr/*.md` | *(none)* |
| `docs/en/changelog/*.md` | `docs/it/changelog/*.md` | *(none)* |
| `docs/en/releases/RELEASES.md` | `docs/it/releases/RELEASES.md` | *(none)* |

Every row except `AGENTS.md` stays in sync after each update. The `AGENTS.md` translations may lag
(a banner says so; English wins) and are re-synced at version bump (§5). `docs/agents/*.md` is
English-only.

**Delegate translations to the `translator` subagent**: give it source path(s), target path(s), and
target language; it writes the files and returns only completion plus terminology doubts. Relay the
doubts to the user.

---

## 5. VERSIONING

The version lives in `package.json` and is bumped **only when the user asks**. The agent then
proposes patch or minor with its reasons and settles it with the user; a major is the user's decision
alone, on the agent's advice (ADR 0009). On that request,
**read `docs/agents/release-tracking.md` §"Version bump" and follow it in order** (version, release
notes, Odoo container reconciliation, AGENTS.md translation sync, doc version numbers, docs pushed
to `main`, then the `npm run increment-version*` script as the last commit, and the maintainer's approval of the
staged version on npm).

---

## 6. ARCHITECTURE DECISION RECORDS

Architectural decisions live in `docs/en/adr/NNNN-<kebab-title>.md` (Lightweight ADR, Michael
Nygard), with the Italian translation in `docs/it/adr/`. Commit both in the same PR as the change
that motivated the decision, and update `CONTEXT.md` if the decision introduces new domain language.

---

## 7. PRE-PUSH CHECKLIST

- [ ] On a feature branch, rebased on `origin/main`, or on its epic for a ticket of one (§2.1,
      §2.3, §2.10)
- [ ] Workflow followed: grilling → spec/implement → `/tdd`, tests passing; for `trivial`,
      maintainer confirmation + `npm test` and `npm run lint` green (§1)
- [ ] Conventional Commits; code and commits in English, comments in Italian (§2.4, §4)
- [ ] No credentials in the diff; secret hook passed without `--no-verify` (§3)
- [ ] GitHub Issue (draft advisory for an undisclosed vulnerability) + Odoo task/subtask exist,
      in the current sprint column (§2.5, §2.6)
- [ ] Changelog EN + IT + `CHANGELOG.md` index line (§2.9)
- [ ] Docs updated: README + IT + ES if public API/props/hooks/config changed; AGENTS.md (EN only)
      if conventions changed; ADR EN + IT if an architectural decision was made (§4, §6)
- [ ] Draft PR toward `main` with `Closes #<issue>` (§2.7), or, for a ticket of an epic, PR toward
      the epic with the merge gate output (§2.10)
