# 11. Audit at every severity, with VEX

Date: 2026-12-15

## Status

Accepted

## Context

ADR 0007 blocks the publish and the nightly run on high and critical advisories of runtime
dependencies. The CRA (Annex I) asks that a product be placed on the market without known
exploitable vulnerabilities, so low and moderate advisories cannot be ignored silently either.
Blocking on every severity without a way to record "present but not exploitable here" would freeze
releases on advisories that do not apply. On 2026-12-15 the runtime dependencies have no advisory
at any severity.

## Decision

1. **Threshold**: `npm run audit:runtime` fails on any advisory, of any severity, on a runtime
   dependency that is not covered by a valid VEX statement. Pull requests stay report-only, the
   publish and the nightly run block, as in ADR 0007.
2. **VEX file**: `vex.cdx.json` at the repository root, in CycloneDX VEX. Each statement names the
   advisory, the affected package, `analysis.state` (`not_affected`, `false_positive`, …),
   `analysis.justification` and `analysis.detail`, and a property `thecore:expires` with a date.
   *(Amended 2026-12-15, #379: the advisory is its GHSA id and the package an npm purl
   `pkg:npm/<name>[@<version>]` in `affects`. Only `not_affected` and `false_positive` clear an
   advisory; a valid statement in another state, such as `exploitable` or `in_triage`, leaves it
   blocking.)*
3. **VEX is checked like the licence policy**: a statement past its expiry, or one without a
   justification, a detail or an expiry, fails the audit; an expired statement must be reviewed
   again.
4. **Release evidence**: the VEX file is attached to the GitHub Release as
   `thecore-auth-X.Y.Z.vex.cdx.json`, the fifth asset of ADR 0008.
   *(Amended 2026-12-22: the audit report, `thecore-auth-X.Y.Z-audit.json`, is attached too and lists
   the statements applied; the assets are now seven, see ADR 0008.)*

## Considered options

- **Block from moderate up, report low**: rejected; it leaves known advisories unhandled.
- **Every severity without VEX**: rejected; an advisory that does not apply could only be removed
  by an update that may not exist.
- **OpenVEX**: rejected; the SBOM is already CycloneDX, and one format keeps the tooling single.

## Consequences

- Every advisory on a runtime dependency is either fixed or explained, with an expiry, in a
  reviewed file.
- Downstream products receive, with each version, the statements they need for their own
  vulnerability handling.
- The audit blocks more often; the nightly `supply-chain` issue surfaces it the next morning.
- The Release asset list of ADR 0008 grows to five names, and they stay a contract.
  *(2026-12-22: seven, with the audit and licence reports; see ADR 0008.)*
