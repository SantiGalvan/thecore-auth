# Threat model

Which risks thecore-auth accepts and which it mitigates, as shipped in phase 1 of the road to 1.0.0
(the CRA readiness spec, #375). It is written for the maintainers of host apps: for each risk it
says what thecore-auth does, and what is left to the host app and to its backend.

How to report a vulnerability: [`SECURITY.md`](../../../SECURITY.md). How a report is handled:
[vulnerability handling](vulnerability-handling.md). The decision behind both and this document:
[ADR 0010](../adr/0010-cra-manufacturer-readiness.md).

## Scope and assumptions

thecore-auth runs in the browser, inside the host app. It guards what it handles on the client: the
credentials it stores, the requests it sends, what it writes to the console, and the integrity of
the published package. It cannot enforce anything on the server.

- **The backend decides.** Every token is validated, and every action authorized, by the host
  app's backend. A token the client accepts proves nothing to the backend.
- **The page is one trust zone.** Any script running in the host app's page (its own code, its
  dependencies, an injected script) can read what thecore-auth stores and call what it exposes.
- **`config.json` is public.** It is served to the browser like any static file: every value in it
  can be read by anyone who can load the app.

## Assets

| Asset | Where it lives | Who can use it |
|-------|----------------|----------------|
| **Session token** | A JWT returned by the login, stored in `localStorage` under `accessToken`, sent as `Authorization: Bearer` by the instances of `createAxiosInstances` | Whoever holds it acts as the user until it expires |
| **Backend token** | The `backendToken` key of `config.json`; after an autologin also in `localStorage` under `accessToken`, sent with every request of the instance | Whoever holds it acts as the autologin user, with no expiry |
| **User data** | The user returned by the backend, stored in `localStorage` under `user` | Personal data of the logged-in user |
| **The npm package** | The `thecore-auth` tarball and the GitHub Release of each version | Code that runs in every host app |

## Summary

| # | Risk | Status | Until |
|---|------|--------|-------|
| 1 | [Session token in `localStorage`](#1-session-token-in-localstorage) | **Accepted**, host app mitigations required | Phase 2 (Odoo #7261) |
| 2 | [Backend token public and never expiring](#2-backend-token-public-and-never-expiring) | **Accepted** for legacy autologin, backend mitigations required | Phase 2 (Odoo #7260) |
| 3 | [Tokens written to the console](#3-tokens-written-to-the-console) | **Mitigated** (#377, #386) | — |
| 4 | [Credential sent to, or renewed from, other origins](#4-credential-sent-to-or-renewed-from-other-origins) | **Mitigated, opt-in** until 1.0.0 (#376) | Default from 1.0.0 |
| 5 | [Supply chain](#5-supply-chain) | **Mitigated** (ADRs 0007, 0008, 0011) | — |
| 6 | [Password shown on screen](#6-password-shown-on-screen) | **Mitigated** by default, **accepted** with `passwordReveal: "timed"` or `"toggle"` (#517, #537) | — |

## 1. Session token in `localStorage`

**Threat.** `localStorage` is readable by every script of the page's origin. A cross-site
scripting (XSS) flaw anywhere in the host app, or a compromised script it loads, can read the
session token and the stored user and send them elsewhere. The attacker then calls the backend as
the user until the token expires, also from another device.

**Status: accepted until phase 2.** Phase 1 does not change where the token is stored: moving it
(for example to an `HttpOnly` cookie set by the backend) needs a backend design that is being
decided in Odoo #7261, and would break every host app without a major (ADR 0009).

**What thecore-auth does.** It limits how long a stolen token is useful, not whether it can be
stolen: with `infiniteSession: false` the session ends at the token's expiry, a token without a
future `exp` is rejected on reload, and logout removes `accessToken` and `user` from
`localStorage`. It never writes the token to the console (risk 3).

**What the host app must do.**

- Serve a **strict Content Security Policy**: `script-src` limited to your own origin (no
  `'unsafe-inline'`, no `'unsafe-eval'`, no third-party script hosts you do not control), and
  `connect-src` limited to your backends, so an injected script can neither run nor send the token
  out.
- **Never render unsanitised HTML**: no `dangerouslySetInnerHTML`, `innerHTML` or
  `document.write` with data from users, URLs or the backend, unless it is sanitised first.
- Keep the token lifetime short on the backend and prefer `infiniteSession: false` where the app
  allows it.

## 2. Backend token public and never expiring

**Threat.** With autologin, `backendToken` sits in `config.json`, which is public (see
[assumptions](#scope-and-assumptions)). Anyone who can load the app can read it and call the
backend as the autologin user. It is not a JWT and never expires: it stays valid until the backend
revokes it. After an autologin it is also stored in `localStorage`, so risk 1 applies to it too.

**Status: accepted for legacy autologin until phase 2.** Downstream products in the field (MyTrack)
depend on autologin; phase 2 replaces it with secure login methods (Odoo #7260), and the 1.0.0 line
deprecates `backendToken`. Until then thecore-auth keeps it working unchanged.

**What thecore-auth does.** It never writes the backend token to the console (risk 3), skips the
session-token checks and the response token renewal on it, and, when `trustedOrigins` is set, sends
it only to trusted origins (risk 4). The repository's pre-commit hook, active where `core.hooksPath`
points to `.githooks` (as in the dev container), blocks committing a quoted `backendToken` value
of 8 characters or more.

**What the host app and its backend must do.**

- Use autologin only where it is needed (kiosks, shared or dedicated devices); everywhere else leave
  `autoLogin` off and `backendToken` empty.
- On the backend, **limit what the backend token authorizes** to what the autologin screen needs:
  its own user or role, no administrative rights, no access to other users' data.
- **Rotate it**: on a schedule, whenever someone who knew it leaves, and at once if it may have
  leaked. Rotation means a new value in the deployed `config.json` and the old one revoked on the
  backend.
- Where the network allows it, restrict where the backend accepts it from (for example the
  addresses of the devices that run autologin).

## 3. Tokens written to the console

**Threat.** Browser logs end up in support screenshots, shared recordings, error-collection
services and remote debugging sessions. A token written to the console travels with them.

**Status: mitigated (#377, #386).** thecore-auth never writes the value of the session token or of the
backend token to the console, whatever `tokenLog` and `isDebug` say:

- `tokenLog` is deprecated and has no effect; when `true`, it logs one warning per page load asking
  to remove the key. It is removed in 1.0.0.
- A failed login, heartbeat or autologin logs only the error message and the HTTP status, never the
  axios error object, whose `config` carries the `Authorization` header and the login body.
- The exported `Dashboard` page follows the same rule: a failed users request logs a fixed text,
  the error message and the HTTP status (#386, since 0.0.231).
- `isDebug` stays available to host apps for their own logs.

**What the host app must do.** Apply the same rule to its own logs: never log a token, an axios
error object or a request config, and keep `isDebug` off in production.

## 4. Credential sent to, or renewed from, other origins

**Threat.** An instance from `createAxiosInstances` adds `Authorization: Bearer <token>` to every
request. Used toward a third-party URL, it hands that service the user's credential (or the backend
token). With `renewTokenFromResponse: true`, a `Token` header in any 2xx response replaces the
session token, so a third party could also set the session.

**Status: mitigated, opt-in until 1.0.0 (#376, [ADR 0012](../adr/0012-trusted-origins.md)).** The
trusted origins are the origin of `baseUri` plus the origins listed in `trustedOrigins`:

- **Key present** (even `[]`): a request to an untrusted origin goes out without `Authorization`
  (it is not blocked), whatever casing the header has and also when the host app set it itself;
  with `renewTokenFromResponse: true`, a renewed token is adopted only from a response of a trusted
  origin (the login and the heartbeat still read their `Token` header from `config.json`
  endpoints). Origins are compared by scheme, host and port; an unparseable URL counts as
  untrusted; an invalid entry is ignored with a warning.
- **Key absent**: the instance behaves as before, and the risk stays open.
- **From 1.0.0** an absent key means `[]`: only `baseUri` is trusted.

**What the host app must do.** Add `trustedOrigins` now, listing every other backend called with the
instance (often `[]`), and use a plain `axios.create()` for third-party URLs.

## 5. Supply chain

**Threat.** A dependency with a known vulnerability, or a licence the host app cannot accept,
reaches the published package; or a tarball not built from this repository is published under its
name.

**Status: mitigated.**

- **Runtime SBOM** ([ADR 0007](../adr/0007-supply-chain-checks.md),
  [ADR 0008](../adr/0008-release-evidence.md)): every published version's GitHub Release carries the
  CycloneDX SBOM of the runtime dependencies, its `.sha256`, the test report, the coverage
  summary, the VEX file, the audit report and the licence report; the SBOM is verified, and all
  the files are stored in a draft Release, before the version is uploaded to npm.
- **Audit at every severity, with VEX** ([ADR 0011](../adr/0011-audit-every-severity-with-vex.md)):
  the publish and the nightly run block on any advisory of a runtime dependency that a valid
  statement of `vex.cdx.json` does not clear; the VEX file is attached to the Release.
- **Licence check** (ADR 0007): deny by default; GPL, AGPL, SSPL and BUSL can never enter the
  runtime tree.
- **Provenance** (ADR 0007): the tarball is published with npm provenance, tied to this repository
  and its publish workflow.
- **Trusted, staged publishing** ([ADR 0017](../adr/0017-trusted-staged-publishing.md)): the workflow
  holds no npm token; npm accepts only `publish.yml` run from `main`, and only to stage a version,
  which nobody can install until the maintainer approves it with 2FA. The job that can stage runs no
  code of the devDependencies.
- **Protected `main`** (ADR 0010): nothing reaches `main` without a pull request and a green `test`
  check, except the maintainer's version bump.

**Residual risk.** A compromised npm account of the maintainer, 2FA included, can still publish; a
stolen GitHub account alone can only stage a version. Either is a severe incident and follows the
[Art. 14 path](vulnerability-handling.md#art-14-path). A compromised devDependency can still alter the
built files before they are staged, and the approval does not detect it: the lockfile, the pinned
actions and Dependabot are the defence. An advisory
published after a release is caught by the next nightly run, not retroactively.

**What the host app can do.** Run `npm audit signatures` to check provenance, verify the SBOM with
`sha256sum -c`, and use the Release SBOM and VEX file in its own vulnerability handling (see
"Release evidence" in the [README](../../../README.md#release-evidence)).

## 6. Password shown on screen

**Threat.** The accessible login can, if the installation asks for it, show the typed password in
clear. Whoever sees the screen reads it: a person behind the user, a camera, a screen share or
recording. On a shared terminal, a password left shown can also be read by the next person who picks
up the device.

**Status: mitigated by default, accepted with `passwordReveal: "timed"` or `"toggle"` (#517, #537,
[ADR 0018](../adr/0018-accessible-login-is-opt-in.md)).**

- Without `accessibleLogin: true`, `Login` adds no control to show the password.
- **`"never"`**, the default: the control does not exist, even with `accessibleLogin: true`. An unknown
  value counts as `"never"`, so a mistake in the config does not expose the password.
- With `"timed"` or `"toggle"`, the password starts hidden and only the user can show it. It is hidden
  again by a second press, at every submit and when the page goes to the background, standby included.
- **`"timed"`**: it is also hidden 10 seconds after the press that showed it, and typing
  does not prolong this.
- **`"toggle"`**: no time limit. The installation that chooses it accepts that a password left shown
  stays readable while the page is in the foreground.

**Residual risk.** With `"timed"` the password is readable for up to 10 seconds at every press.
Microsoft Edge adds its own control to password fields: `Login` hides it only with
`accessibleLogin: true`, whatever `passwordReveal` says.

**What the host app must do.** Do not set `passwordReveal` to `"timed"` or `"toggle"` on shared
terminals and on screens in public view; where the other devices use one of them, a device config can
set `"never"` for a single device. Without the accessible login, hide Edge's control with the CSS rule
`input::-ms-reveal { display: none; }`. Choose `"toggle"` only where the screen is seen by its user
alone.

## Out of scope

- The security of the backend: token issuing and validation, authorization, rate limiting.
- The host app's own code and dependencies, beyond the mitigations asked above.
- Phase 2 (secure login methods, token storage, security contact: Odoo #7259, #7260, #7261), which
  will update risks 1 and 2 of this document.
