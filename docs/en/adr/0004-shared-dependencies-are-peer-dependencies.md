# 4. Shared dependencies are peer dependencies

Date: 2026-12-09

## Status

Accepted

## Context

thecore-auth declared `react` and `react-dom` as peer dependencies. Every other package it uses
was a regular dependency, `react-router-dom` included. The README told host apps they did not
need to install `react-router-dom`, and the package re-exported only 11 router symbols.

An app that needed another router symbol (`Navigate`, `useSearchParams`) therefore added its own
`react-router-dom`. Nothing kept that copy on the same major as the package's. With two copies
there are two Router contexts: a `useNavigate` in the app does not see the `<BrowserRouter>` of
the package, or the other way round, and the app fails at runtime ("useNavigate() may be used only
in the context of a <Router>").

The question came from MyReservation (Odoo MyDeli #6805). The agent of that host app flagged its
own router and icon packages as a problem, and the build size was being investigated.

## Decision

1. **The criterion.** A dependency is **shared** when it carries a React context or state that
   must be unique across the host app and thecore-auth. Every other dependency is **internal**.
2. **Shared dependencies are peer dependencies**: `react`, `react-dom` and now `react-router-dom`
   (`^7.1.3`, the lowest version a host app may use). They stay in `devDependencies` for the tests
   and the demo app, at a version inside the peer range that may be higher than its floor (#310).
   *(Amended 2026-12-23, #497: the floor of a shared dependency is the lowest version of the supported
   major with no known advisory of any severity, and rises when a new advisory comes out. The floor
   of `react-router-dom` becomes `^7.18.5`; `react` and `react-dom` stay at `^19.0.0`, which has
   none. This replaces the choice made in 0.0.226 to keep `^7.1.3` so that no host app had to
   upgrade: npm moves the router by itself, unless the host app pins an older version. ADR 0009 says
   which version may raise a floor.)*
   *(Amended 2026-12-23, #498: the nightly run audits the floors (ADR 0007). When the supported major
   has a version that fixes the advisory, the floor rises; a VEX statement (ADR 0011) is for an
   advisory with no such version that does not affect thecore-auth. The whole router API is
   re-exported, so a host app may use the vulnerable part even when thecore-auth does not. No script
   can tell the two cases apart: the rule is for whoever writes the statement. The floors of `react`
   and `react-dom` rise together: each `react-dom` asks for its own version of `react`.)*
3. **The whole router API is re-exported** from the package entry
   (`export * from 'react-router-dom'`). Host apps import the router from the package and do not
   declare `react-router-dom` themselves.
4. **Internal dependencies stay regular dependencies**, for example `react-icons`. A host app that
   also uses one declares it itself at the same major, and npm installs a single copy.
5. The README section "Shared and internal dependencies" lists every dependency with its kind and
   what the host app does, plus a block that host-app agents can paste into their instructions.

## Considered options

- **Keep `react-router-dom` a regular dependency and only document the rule**: rejected. A
  mismatched major still yields two Router contexts, silently.
- **Re-export only the router symbols that are missing today** (`Navigate`, `useSearchParams`):
  rejected. The list goes stale with every new need, and the app falls back to its own import.
- **Make every dependency a peer** (`react-icons`, `axios`, …): rejected. They carry no context,
  so a second copy costs only weight, and every host app would have to install them.

## Consequences

- One router copy per host app; a host app on another major fails at `npm install` (ERESOLVE)
  instead of at runtime.
- npm ≥ 7 installs peers automatically, so host apps that never declared `react-router-dom` see no
  change.
- The router's public API becomes part of the package's public API. A router major is already a
  breaking change through the peer range, so this adds no new kind of break.
- With `export *`, a local export of thecore-auth with the same name as a router export silently
  shadows the router's one (ES modules give no error). `src/index.test.js` compares the package's
  own exports with the runtime exports of `react-router-dom` and fails on any collision, asking to
  rename the new export.
- A future dependency is classified with the criterion above before it is added.
