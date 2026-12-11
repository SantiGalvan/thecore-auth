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
3. **Report-only on pull requests, blocking on publish and nightly.**
   - `.github/workflows/supply-chain-report.yml` runs audit and licence check on every PR toward
     `main` with `continue-on-error` and writes the outcome in the job summary; the PR check stays
     green.
   - `.github/workflows/publish.yml` generates the runtime SBOM, then runs audit and licence check
     on it before tests, build and `npm publish`: a failure leaves npm untouched.
   - `.github/workflows/nightly-supply-chain.yml` runs both checks on `main` every night (and on
     manual dispatch). On failure it opens an issue labelled `supply-chain`, or comments on the
     open one; when green it closes it. At most one such issue is open.
4. **JSON licence policy, modelled on the ATOM CI rules.** The rules are copied, the Ruby scripts
   are not: `scripts/licenceCheck.js` (`npm run licence-check`) is a Node script tested with vitest
   as a CLI. It reads the runtime SBOM and `licence-policy.json`:
   - `allowed`: the accepted SPDX identifiers (today MIT, MIT-0, ISC, 0BSD, BSD-2-Clause,
     BSD-3-Clause, Apache-2.0, BlueOak-1.0.0, CC0-1.0, Unlicense), enough for the current tree to
     pass with no exceptions;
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
   runtime SBOM that the gates checked as an asset (`contents: write`).
7. **Manual repository settings.** Outside the code, the maintainer enables by hand in the GitHub
   repository settings:
   - **Dependabot security updates** (Settings → Code security);
   - **CodeQL default setup** (Settings → Code security → Code scanning).

## Considered options

- **Audit and licence-check every dependency, devDependencies included**: rejected. Findings in the
  build and test toolchain (vite, eslint) would block a package that does not ship them.
- **Use `npm audit --omit=dev` and `npm sbom --omit=dev`**: rejected. They miss runtime
  dependencies that are also devDependencies, 19 of the 27 for the audit and 6 for the SBOM at the
  time of the spec.
- **Block pull requests on the audit**: rejected. An advisory published upstream would freeze
  unrelated work; the nightly run and the publish gate catch it instead.
- **Port the ATOM CI Ruby scripts**: rejected. They would add a Ruby runtime to a Node repo; the
  rules are what matters, and a Node script is testable with the existing vitest suite.
- **A third-party licence checker (e.g. `license-checker`) or a licence policy in YAML**: rejected.
  An off-the-shelf tool does not express the never-excepted list and expiring exceptions; JSON is
  read with no extra dependency and changes through a reviewed PR like any other file.
- **Start the licence check as report-only**: rejected. The runtime tree is already clean after
  #278 and #279, so blocking costs nothing and prevents a regression from day one.
- **One Dependabot PR per package**: rejected. Weekly grouped minor/patch PRs keep review cost low;
  majors stay separate because they are never trivial.

## Consequences

- No version reaches npm with a high or critical advisory or a licence outside the policy on a
  runtime dependency; a failing gate stops the publish workflow before `npm publish`.
- A pull request never fails because of the supply-chain report; its summary shows the risk before
  merge. Advisories published after a merge surface the next night as a `supply-chain` issue.
- A new licence, or an exception, goes through a reviewed change of `licence-policy.json`; an
  exception expires and must be reviewed again. GPL, AGPL, SSPL and BUSL can never enter the
  runtime tree.
- Dependabot PRs arrive every Monday; minor/patch PRs are cheap to process, but each still gets an
  issue, an Odoo main task and a changelog entry.
- Every published version has a GitHub Release with its runtime SBOM, and its tarball carries
  provenance. Provenance needs GitHub-hosted runners and a valid `NPM_TOKEN`.
- If the Release step fails after `npm publish`, re-running the job fails on the already published
  version: the Release is created by hand with `gh release create` and `npm run sbom:runtime`.
- Dependabot security updates and CodeQL depend on repository settings, not on code: they are
  effective only once the maintainer enables them.
- `ua-parser-js` stays on the 1.x (MIT) line until it is removed or replaced; that choice is
  tracked outside this ADR.
