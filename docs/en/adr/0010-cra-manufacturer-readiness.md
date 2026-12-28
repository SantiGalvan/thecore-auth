# 10. CRA manufacturer readiness

Date: 2026-12-15

## Status

Accepted

## Context

The Cyber Resilience Act (Regulation (EU) 2024/2847) applies its reporting obligations (Art. 14)
from 11 September 2026 and the rest from 11 December 2027. thecore-auth is MIT and public on npm,
but the company embeds it, through SPOT-AUTH, in products it sells to its customers: MyTask
Planner, MyTask Manutentore, MyReservation and MyTrack (the **downstream products**,
`CONTEXT.md`). The company is therefore the manufacturer, and thecore-auth is a component it has
to keep secure for as long as those products are supported.

Before this decision the repository had no `SECURITY.md`, no declared support period, no procedure
for actively exploited vulnerabilities, and no protection on `main`. GitHub private vulnerability
reporting was already enabled. The company has not yet named who files CRA notifications.

MyTrack (Florim and Bancolini) uses autologin with the backend token and will stay on a 0.0.x
version while a new MyTrack is built on the secure login methods planned for 1.0.0.

## Decision

1. **Role.** The repository is maintained as the component of a manufacturer: it produces what
   the downstream products need for their own conformity (SBOM, VEX, support period, vulnerability
   handling). The legal qualification is an assumption for the company's CRA owner to validate.
2. **Reporting channels** in `SECURITY.md` (EN, with IT and ES translations under `docs/`):
   GitHub private vulnerability reporting, plus the maintainer's addresses
   `santiagogalvancolorado@gmail.com` and `s.galvancolorado@bancolini.com`, until a shared company
   alias replaces or joins them. Acknowledgement within 5 working days.
3. **Support period** (`CONTEXT.md`): each major receives security fixes for five years from its
   first release, also after a newer major ships; extended if a downstream product is sold with a
   longer commitment.
4. **Maintenance line 0.0.x** (`CONTEXT.md`): the last 0.0.x version before 1.0.0 starts a
   `maintenance/0.0.x` branch, published under its own npm dist-tag, receiving security fixes and
   critical bug fixes for five years from that version, or less if MyTrack migrates first. Branch
   and publishing are set up together with 1.0.0.
   *(Amended 2026-12-28, #539: from 0.1.0 the pre-1.0.0 line is 0.x (ADR 0009, decision 6). The last 0.x
   version starts the line, on a `maintenance/0.x` branch. Read "0.0.x" as "0.x" throughout this ADR.)*
5. **Vulnerability handling** in `docs/en/security/` (IT and ES translations): triage and CVSS
   scoring, timelines, GitHub Security Advisory and CVE, the notice to downstream products, a
   threat model, and the Art. 14 path: for an actively exploited vulnerability or a severe
   incident the maintainer alerts the company's CRA owner within 24 hours, so that the early
   warning (24 h), the notification (72 h) and the final report (14 days after the fix) reach the
   ENISA single reporting platform. Until the owner is named, the procedure says so.
   *(Amended 2026-12-22: the company has a CRA contact. The maintainer receives the report and
   forwards it to that contact within 24 hours of becoming aware. Public documents name the role,
   never the person or the address.)*
6. **Ruleset on `main`**: pull request required, the `test` check green and the branch up to date,
   no force push, no deletion; no required approval (one maintainer cannot approve their own pull
   request) and no linear history (epic pull requests use merge commits). The repository admin can
   bypass it, so `npm run increment-version*` keeps pushing the bump straight to `main` and
   `publish.yml` does not change. The ruleset is versioned as JSON in the repository.

## Considered options

- **Treat thecore-auth as a non-monetised open-source component outside the CRA**: rejected. The
  company sells products that embed it.
- **Support only the latest major**: rejected. It is below the CRA minimum when a major lasts less
  than five years.
- **No maintenance of the 0.0.x line**: rejected. MyTrack is a sold product and would be left
  without fixes.
- **Bump through a pull request, or publish on a `v*` tag**: rejected. Admin bypass keeps the bump
  and publish procedure unchanged.
- **Required signed commits**: postponed to a later ticket; it needs a signing key in every
  environment that commits, the agent's included.

## Consequences

- A reporter can find how to report, and the downstream products can show their customers how
  vulnerabilities in this component are handled.
- Every major costs five years of security fixes; with ADR 0009 majors stay few.
- From 1.0.0 two lines are maintained: the current major and `maintenance/0.0.x`.
- Nothing reaches `main` without a pull request and a green `test` check, except the admin's bump.
- The Art. 14 procedure is incomplete until the company names its CRA owner. *(Resolved 2026-12-22,
  see decision 5.)*
