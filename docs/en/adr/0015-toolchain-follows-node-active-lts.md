# 15. The toolchain follows Node's Active LTS

Date: 2026-12-21

## Status

Accepted. Supersedes the "Node 24" choice of the dev toolchain majors epic (#398).

## Context

The dev container and the four GitHub Actions workflows (`test`, `publish`, `supply-chain-report`,
`nightly-supply-chain`) ran on Node 24, which entered Maintenance on 2026-10-20. Node 26 became
Active LTS on 2026-10-28 (Maintenance from 2027-10-20, end of life 2029-04-30). The MyReservation
team, on Node 24, proposed Node 26 as the base for every product from 2027 (Odoo #7432). From Node
27 on, Node.js ships one major a year and promotes it to LTS every October.

The package runs in the browser and declares no `engines`: the Node version is a toolchain choice
(build, tests, lint, supply-chain checks, publish) and does not reach host apps.

## Decision

1. **Active LTS.** The dev container and every workflow run on the Node major that is Active LTS:
   Node 26 today. Dev and CI use the same major, enforced by `scripts/workflowActions.test.js`.
2. **Image major pinned.** The dev container uses
   `mcr.microsoft.com/devcontainers/javascript-node:<image major>-<node major>-<debian>`
   (`5-26-trixie` today), so a new image release cannot change the base or the bundled tools
   unannounced.
3. **Reviewed every October.** When a new major becomes Active LTS (next: Node 27 on 2027-10-20),
   the move goes through the normal workflow (AGENTS.md §1). A yearly Odoo review task, due
   2027-10-31, reminds it.
4. **No `engines` field.** Host apps choose their own Node; this decision binds only the repo's
   toolchain.

## Considered options

- **Stay on Node 24 until its end of life (2028-04-30)**: rejected; Maintenance gets only critical
  fixes, and the company products are converging on Node 26.
- **Follow Current (odd majors)**: rejected; a Current major lives six months, and dependencies
  often lag behind it.
- **Floating image tag (`26-trixie`)**: rejected; the image major can change the Debian base or the
  installed tools without a commit in this repo.

## Consequences

- One toolchain bump a year, in the October review; a lockfile dependency whose `engines` excludes
  the new major blocks the move until it is resolved.
- `AGENTS.md` §3 names the current major; its IT/ES translations follow at the next version bump.
- The GitLab deploy template moves to Node 26 separately (#448).
