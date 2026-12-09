# 3. The package ships no holiday calendar

Date: 2026-12-09

## Status

Accepted

## Context

The package exported `useCalendar`, a hook built on `date-holidays` that listed a country's
public holidays and generated weeks, months and day ranges. `CalendarExample` demoed it, and the
default `Dashboard` (the default `firstPrivateElement` of `PackageRoutes`) rendered that demo.

`date-holidays` was a runtime dependency, so every host app installed and bundled it: about
675 kB minified with `astronomia`, `moment` and `date-holidays-parser`, whether it used the hook
or not.

During the triage of #237 the 184 projects of the company GitLab group were searched (default and
`release/3` branches). 15 of them depend on `@dev/spot-auth`, which wraps thecore-auth:

- `useCalendar` and `date-holidays` appear in no source file, only in READMEs, research docs and
  lockfiles.
- The only runtime path is the demo: three dev/demo apps render `<PackageRoutes />` without a
  `firstPrivateElement`, so they show the default `Dashboard`. Every product app passes its own
  private page.

thecore-auth is public on npm, so unknown external users may exist.

The test suite (ADR 0002) had also recorded two bugs in this code: observances counted as
holidays (#155) and a holiday of another year reported as not a holiday (#157).

## Decision

1. **No holiday calendar in the package.** `useCalendar` and `CalendarExample` are removed,
   `date-holidays` leaves `dependencies`, and the default `Dashboard` renders without a calendar
   section.
2. **A deliberate breaking change.** Removing a public export breaks the rule that changes stay
   backward compatible for host apps. The exception is accepted because no known consumer uses the
   hook and its cost falls on every host app.
3. **No replacement API.** An app that needs holidays installs `date-holidays` itself and calls
   `new Holidays(country).getHolidays(year)` directly.
4. #155 and #157 are closed as `wontfix`: the code they describe no longer exists.

## Considered options

- **Keep the hook, make `date-holidays` an optional peer dependency**: rejected; it keeps a public
  API nobody uses and moves the install burden onto whoever does.
- **Keep the hook and fix #155 and #157**: rejected; it fixes code with no known user and keeps
  the bundle cost.

## Consequences

- Host apps drop `date-holidays` and its dependencies from their install and bundle.
- An external user importing `useCalendar` gets an import error on upgrade; the changelog and the
  release notes flag the break and give the migration.
- The default `Dashboard` no longer demos a calendar.
