# 7. Supply-chain checks

Date: 2026-12-11

## Status

Accepted

## Context

thecore-auth ships to host apps through npm, and nothing checked what it brings in. A runtime
dependency could carry a known high or critical vulnerability, or move to a licence a host app
cannot accept, and the maintainer found out by chance: that is how `ua-parser-js` 2.x
(AGPL-3.0-or-later) reached the published package, fixed by hand in #276 / #278. Dependency updates
were manual and irregular, published versions had no GitHub Release, and a host app could not
verify where a tarball was built or which packages it contains.

The company's ATOM CI line (Gabriele Tassoni) already enforces a licence policy and a security gate,
with Ruby scripts. This repo is a Node package built on GitHub Actions, and the spec is #280.

Two quirks of npm shaped the implementation. `npm sbom --omit=dev` drops every package reached by
any dev edge, and `npm audit --omit=dev` drops every package also listed in `devDependencies` with
its transitive dependencies. Here `axios`, `jwt-decode`, `react-icons` and `react-router-dom` sit in
both lists, so the built-in flags cover only part of what host apps install (#281, #283).

## Decision

1. **Scope: Runtime dependencies only.** A **Runtime dependency** (`CONTEXT.md`) is any package a
   host app installs because of thecore-auth: the shared (peer) and internal (regular) dependencies
   of ADR 0004 and all their transitive dependencies. devDependencies are not, even when a runtime
   dependency is also listed among them. The audit and the licence check judge runtime
   dependencies only.
2. **Runtime SBOM and audit, computed by the repo.** `npm run sbom:runtime`
   (`scripts/runtimeSbom.js`) filters the full CycloneDX `npm sbom` to the packages reachable from
   `dependencies` + `peerDependencies`. `npm run audit:runtime` (`scripts/runtimeAudit.js`) runs
   `npm audit --json` on the full tree and keeps the high and critical advisories of the packages
   in that SBOM. Neither uses `--omit=dev` (see Context).
   *(Amended 2026-12-15, #379: the audit keeps advisories of every severity, unless a valid
   statement of `vex.cdx.json` covers them; see ADR 0011.)*
3. **Report-only on pull requests, blocking on publish and nightly.**
   - `.github/workflows/supply-chain-report.yml` runs audit and licence check on every PR toward
     `main` with `continue-on-error` and writes the outcome in the job summary; the PR check stays
     green.
   - `.github/workflows/publish.yml` generates the runtime SBOM, then runs audit and licence check
     on it before tests, build and `npm publish`: a failure leaves npm untouched.
   - `.github/workflows/nightly-supply-chain.yml` runs both checks on `main` every night (and on
     manual dispatch). On failure it opens an issue labelled `supply-chain`, or comments on the
     oldest open one instead of opening another; when green it closes it.
     *(Amended 2026-12-22: the nightly run judges two sets of versions, the lockfile and the **fresh
     resolution** (`CONTEXT.md`), because host apps resolve our ranges and never see our lockfile.
     It also generates and verifies the SBOM of both, and keeps SBOMs and reports for 90 days as
     **nightly evidence**, also when red. Any failure goes to the same issue, assigned to the
     maintainer; the failure email is GitHub's own notification, with no SMTP secret. The fresh
     resolution does not gate the publish: an upstream problem must not hold back an urgent security
     release.)*
     *(Amended 2026-12-23, #498: the nightly run also audits a third set of versions, the **floors**
     (`CONTEXT.md`) of the shared dependencies, with their transitive dependencies at the newest
     versions allowed. An advisory can affect a floor and neither of the other two sets, and nothing
     said that the floor had to rise (ADR 0004). Audit only: the licences are already judged on the
     other sets. Like the fresh resolution, the floors do not gate the publish. For every set, the
     audit names the dependency of `package.json` that brings in a vulnerable transitive package.)*
4. **JSON licence policy, modelled on the ATOM CI rules.** The rules are copied, the Ruby scripts
   are not: `scripts/licenceCheck.js` (`npm run licence-check`) is a Node script tested with vitest
   as a CLI. It reads the runtime SBOM and `licence-policy.json`:
   - `allowed`: the accepted SPDX identifiers, permissive licences only (MIT, ISC, BSD,
     Apache-2.0 and the like; the list lives in the file), enough for the runtime tree to pass
     with no exceptions on day one;
   - **deny by default**: a licence not allowed and not validly excepted fails, and so does a
     package with no declared licence;
   - `never_excepted`: `GPL-*`, `AGPL-*`, `SSPL-*`, `BUSL-*`, which no exception can allow; an
     exception naming one makes the policy invalid;
   - `exceptions`: package, optional semver range, licence, mandatory `note` and `expires` date. An
     expired exception fails the check; one without a note or an expiry makes the policy invalid.
   - SPDX expressions: `OR` passes when any alternative passes, `AND` when every term passes,
     `WITH` is judged on its base licence, parentheses are supported.
   - Exit codes: 0 compliant, 1 violations (each one named with package, version, licence and
     reason), 2 invalid policy, 3 unreadable SBOM. The check blocks from day one.
5. **Dependabot.** `.github/dependabot.yml` updates npm every Monday in two grouped PRs, `runtime`
   (production minor + patch) and `dev` (development minor + patch), with each major in its own PR,
   and keeps the GitHub Actions up to date on the same day. The semver-major of `ua-parser-js` is
   ignored, so the AGPL 2.x line is never proposed. `docs/agents/dependabot.md` tells agents that
   a minor/patch PR passing tests, lint and licence check is `trivial`, and that a major, a needed
   code change or a licence failure takes the full workflow.
6. **GitHub Release with SBOM, and npm provenance.** The publish workflow runs `npm publish
   --provenance` (`id-token: write`), which ties the tarball to this repository and run; a host app
   verifies it with `npm audit signatures`. It then creates the GitHub Release `vX.Y.Z` with the
   runtime SBOM that the gates checked as an asset (`contents: write`). ADR 0008 extends the
   Release assets into the release evidence and verifies the SBOM before `npm publish`.
   *(Amended 2026-12-22: the Release is created first, as a draft, and becomes public after
   `npm publish`; see ADR 0008.)*
   *(Amended 2026-12-22: ADR 0017 replaces `npm publish` with `npm stage publish`, still with
   provenance; the Release becomes public after the maintainer approves the version.)*
   *(Amended 2026-12-22: the GitHub Actions updates arrive in one grouped PR.)*
7. **Manual repository settings.** Outside the code, the maintainer enables by hand in the GitHub
   repository settings:
   - **Dependabot security updates** (Settings → Code security);
   - **CodeQL default setup** (Settings → Code security → Code scanning);
   - *(2026-12-22)* **Require actions to be pinned to a full-length commit SHA** (Settings → Actions →
     General), once decision 8 is on `main`, checking that CodeQL and Dependabot still run.
8. **Actions pinned by commit SHA** *(added 2026-12-22)*. Every `uses:` in the workflows names a full
   commit SHA, with the version in a comment, and a test enforces it: a tag can be moved to other
   code, and `publish.yml` holds the npm token.
   *(Amended 2026-12-22: ADR 0017 replaces the token with trusted publishing. The rule stays: moved
   code could use the workflow's identity on npm.)*

## Considered options

- **Audit and licence-check every dependency, devDependencies included**: rejected. Findings in the
  build and test toolchain (vite, eslint) would block a package that does not ship them.
- **Use `npm audit --omit=dev` and `npm sbom --omit=dev`**: rejected during #283 and #281. On the
  tree of that time the audit covered 8 of the 27 runtime dependencies and the SBOM listed 6 of
  the 27.
- **Block pull requests on the audit**: rejected. An advisory published upstream would freeze
  unrelated work; the nightly run and the publish gate catch it instead.
- **Port the ATOM CI Ruby scripts**: rejected. They would add a Ruby runtime to a Node repo; the
  rules are what matters, and a Node script is testable with the existing vitest suite.
- **Start the licence check as report-only**: rejected. The runtime tree is already clean after
  #278 and #279, so blocking costs nothing and prevents a regression from day one.

## Consequences

- No version reaches npm with a high or critical advisory or a licence outside the policy on a
  runtime dependency; a failing gate stops the publish workflow before `npm publish`. Since
  ADR 0011, an advisory of any severity without a valid VEX statement stops it too.
- A pull request never fails because of the supply-chain report; its summary shows the risk before
  merge. Advisories published after a merge surface the next night as a `supply-chain` issue.
- A new licence, or an exception, goes through a reviewed change of `licence-policy.json`; an
  exception expires and must be reviewed again. GPL, AGPL, SSPL and BUSL can never enter the
  runtime tree.
- Dependabot PRs arrive every Monday; minor/patch PRs are cheap to process, but each still gets an
  issue, an Odoo main task and a changelog entry.
- Every published version has a GitHub Release with its runtime SBOM, and its tarball carries
  provenance. Provenance needs GitHub-hosted runners and a valid `NPM_TOKEN`.
  *(Amended 2026-12-22: with ADR 0017 it needs the trusted publisher instead of the token.)*
- If the Release step fails after `npm publish`, re-running the job fails on the already published
  version: the Release is created by hand with `gh release create` and `npm run sbom:runtime`.
  Superseded by ADR 0008, where the Release is drafted before `npm publish` and a re-run completes it.
- Dependabot security updates and CodeQL depend on repository settings, not on code: they are
  effective only once the maintainer enables them.
- `ua-parser-js` stays on the 1.x (MIT) line until it is removed or replaced; that choice is
  tracked outside this ADR.
