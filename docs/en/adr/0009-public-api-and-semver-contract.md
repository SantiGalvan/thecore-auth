# 9. Public API and semver contract

Date: 2026-12-15

## Status

Accepted

## Context

thecore-auth has been published as `0.0.x` since its first release: under semver every `0.0.x`
version may break anything, and nothing said which parts of the package host apps could rely on.
The company's downstream products (SPOT-AUTH, then MyTask Planner, MyTask Manutentore,
MyReservation, MyTrack) use most of what `src/index.js` exports, including the
`react-router-dom` re-exports, `axios`, `ReactDOM`, the SPOT RFID and MyTask components and the
experimental `SmartLogin`.

The Cyber Resilience Act (ADR 0010) needs security updates that a downstream product can install
without breaking. Version 1.0.0 is where the package starts promising that. The maintainer wants
few majors, and first asked for removals in minor versions; host apps depend on the package with
npm's default caret range (`^1.2.0`), which installs every new minor automatically, so a removal
in a minor would break a downstream product on its next `npm install` without anyone choosing to
upgrade.

## Decision

1. **Public API** (`CONTEXT.md`): every export of the package entry, re-exports included, the
   `config.json` keys, the CSS variables and the `setup-deploy` command. Nothing exported today is
   excluded or removed before 1.0.0.
2. **Semver from 1.0.0** *(from 0.1.0, see decision 6)*. A patch fixes without changing the public API; a minor adds to it; only a
   major removes or changes something in it.
   *(Amended 2026-12-23, #497: raising the floor of a shared dependency within the same major (ADR 0004)
   is a minor, announced in the release notes. The host app's code does not change, but an app that
   pins an older version gets an ERESOLVE at install. Waiting for a planned major would hold back
   security fixes. Moving to another major of a shared dependency stays a major.)*
3. **Deprecation before removal.** A part of the public API is deprecated in a minor: documented in
   README, `DOCUMENTATION_IT.md`, `DOCUMENTATION_ES.md` and the release notes, and, when used, it
   logs one `console.warn` naming its replacement and the major that removes it.
   *(Exception, 2026-12-28, #537: `accessibleLogin` is announced in the documentation only; the reason is
   in ADR 0018, point 10.)*
4. **Removals grouped in planned majors**: at most one major a year, announced in the release
   notes of the minor that deprecates what it will remove.
5. **Three bump scripts**: `npm run increment-version` (patch, unchanged),
   `npm run increment-version:minor`, and `npm run increment-version:major`, which asks for a
   `y/n` confirmation in the console before running `npm version major` and pushing.
6. *(Added 2026-12-28, #539)* **Semver from 0.1.0.** The version after 0.0.242 is 0.1.0, and the rules
   above apply from there: nothing in the public API is removed or changed before 1.0.0.
   - A **patch** is a fix, security included, or a release of documentation or internal tooling only.
   - A **minor** adds to the public API, deprecates part of it, visibly changes a default look or
     behavior, or raises a floor (`CONTEXT.md`). A release with both kinds of change is a minor.
   - Only the latest 0.x version receives fixes: an older minor updates to it.
   - At every bump the agent proposes the type with its reasons, and the maintainer weighs it before
     the bump. A major is decided by the maintainer alone, on the agent's advice.

## Considered options

- **Removals in minor versions, to keep the major low**: rejected. With `^` ranges a removal
  reaches every downstream product at its next install and breaks it in production; asking every
  host app to pin with `~` relies on each one remembering, and would also hold back security fixes
  shipped as minors.
- **A narrower public API** (excluding `SmartLogin`, the router re-exports, `axios`, `ReactDOM`,
  the SPOT RFID and MyTask components): rejected. The company's products use them; the goal is to
  make what is exported safe, not to stop promising it.
- **Removal in the next major whenever needed**: rejected in favour of grouped majors, so the major
  number moves slowly.
- **Additions as 0.0.x patches until 1.0.0** *(2026-12-28)*: rejected. The number did not tell a fix from
  a new feature, and `^0.0.242` matches that version alone, so no fix reached a host app by itself.
  `^0.1.0` installs every 0.1.x patch and leaves the next minor to the host app.
- **Fixes for the previous 0.x minor too** *(2026-12-28)*: rejected. Minors do not break, so updating is
  safe, and a second branch would have to be published at every fix.
- **A single `release -- <type>` script with confirmation for every type**: rejected by the
  maintainer; only the major needs a confirmation.

## Consequences

- From 0.1.0 a host app can take any minor or patch without changing its code.
- Every deprecated key or export keeps working, with one warning, until a planned major.
- `react-router-dom` is re-exported whole, so a major of the router is a major of thecore-auth.
- The bump procedure in `docs/agents/release-tracking.md` must say which script to run.
