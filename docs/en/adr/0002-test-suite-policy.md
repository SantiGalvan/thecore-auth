# 2. Test suite policy for the existing codebase

Date: 2026-12-02

## Status

Accepted

## Context

Every future change goes through `/tdd`, but the existing code in `src/` had only two
test files. Without tests on what already exists, a TDD change has nothing to protect
the behavior around it, and existing bugs stay invisible. We decided to write a test
suite for the existing code before further changes, and had to choose how strict it
is, how it mocks, and what happens when a test uncovers a bug.

## Decision

1. **Full coverage, reached by ratchet.** Every file in `src/` is in scope, including
   `App.jsx`, `main.jsx`, demo code, and the experimental Smart login page; only SVG,
   CSS, and test helpers (`src/test/**`) are excluded. Coverage is measured with
   `@vitest/coverage-v8`. Thresholds rise with `coverage.thresholds.autoUpdate` while
   the suite is built, so coverage can never drop; the last ticket pins 100% on lines,
   functions, statements, and branches and removes `autoUpdate`.
2. **Exclusions must be justified.** `/* v8 ignore */` is allowed only next to a
   comment explaining why the code cannot run under jsdom, or why it cannot run at
   all. Unreachable code is excluded only with a comment linking its `needs-triage`,
   `found-by-tests` issue, and the exclusion goes when that issue is resolved.
   *(Amended 2026-12-03, #80: pinning 100% before the fixes needs the unreachable
   code that decision 4 defers to be excluded meanwhile.)*
3. **Layered mocks plus real-provider integration.** Unit tests of contexts, pages,
   and hooks mock `axiosInstance.js`, and mock collaborator contexts through their
   hooks. The main flows (login, autologin, logout, expiring and infinite session,
   protected and admin routes, failed `config.json` load) also get integration tests
   with the real provider tree, mocked only at the network: global `fetch` is stubbed
   (it loads `config.json`, outside axios), and `axios` is mocked so that the real
   library and its real interceptors run against a fake adapter. `axiosInstance.js`'s
   own tests use the same network seam. Integration therefore exercises the
   interceptor-driven paths (e.g. 401 → logout) that a mocked `axiosInstance.js`
   would hide.
4. **The suite does not change `src/`.** The only exception is a justified
   `v8 ignore` comment. Module-level state (such as the cached axios instance) is
   reset with `vi.resetModules()` and dynamic imports, not with test-only exports.
   Code that cannot be tested without changing it gets a `needs-triage`,
   `found-by-tests` issue and is handled with the bug fixes, after the suite.
5. **Bugs are recorded, not fixed, while the suite is written.**
   - A *clear bug* gets an `it.fails` test asserting the correct behavior, with the
     issue number in its title, and an issue labeled `bug`, `ready-for-agent`,
     `found-by-tests`. When the fix lands, `it.fails` turns red and must be removed.
   - A *doubtful behavior* gets a normal test pinning the current behavior, with a
     comment linking an issue labeled `needs-triage`, `found-by-tests`; the maintainer
     decides whether it is intended.
   - Fixes start only after the suite is complete; the Odoo task is created when a
     fix starts, not when the issue is opened.
6. **Tests run in CI.** A `test.yml` workflow runs the suite on every PR to `main`,
   and `publish.yml` runs `npm test` before building.

## Considered options

- **Lower or no threshold**: rejected; the maintainer wants every file with logic or
  interaction tested, and a gate is the only way to keep it that way.
- **Fixed 100% threshold from day one**: rejected; `npm test` would stay red for the
  whole effort.
- **Fix bugs as they are found**: rejected; it mixes characterization with behavior
  changes, so a test could be written against the fixed code without ever proving the
  original bug.
- **Mock HTTP with MSW**: rejected in favor of `vi.mock`, matching the existing tests.

## Consequences

- Every future PR must keep 100% coverage, so new code ships with its tests.
- `it.fails` tests in the suite are intentional: each one is an open, tracked bug.
- The operational rules live in `docs/agents/testing.md`; this ADR records why.
