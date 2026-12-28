# thecore-auth

An authentication package that host apps install to get login, session handling, and protected routing against a thecore backend.

## Language

### Actors

**Host app**:
The application that installs `thecore-auth` and configures it through `config.json`.
_Avoid_: client, consumer, project

**User**:
The person who authenticates in a host app.
_Avoid_: account, operator, client

**Downstream product**:
A product the company sells to its customers that embeds thecore-auth, directly or through another package (SPOT-AUTH, then MyTask Planner, MyTask Manutentore, MyReservation, MyTrack). Because downstream products exist, the company is the manufacturer of thecore-auth under the Cyber Resilience Act.
_Avoid_: client app, customer project

**CRA contact**:
The company's contact for the Cyber Resilience Act: receives the reports the maintainer forwards and files the notifications Art. 14 requires. Public documents name the role, never the person or the address.
_Avoid_: CRA owner, CRA team, CRA responsible

### Configuration

**Bundled config**:
The `config.json` the host app ships with its build, served at `/config.json`; the same for every device running that build.
_Avoid_: default config, public config

**Device config**:
A `config.json` picked on a single device and stored there. Its keys override the same keys of the bundled config; keys it does not carry keep the bundled value. Optional: a host app opts in by letting the user pick one.
_Avoid_: local config, user config, installation config (an installation spans many devices)

**Effective config**:
The bundled config with the device config laid over it: what the host app reads through `useConfig()` and what the package's authenticated requests use.
_Avoid_: merged config, runtime config

### Authentication

**Autologin**:
Authentication without credentials, using the backend token shared by the whole installation.
_Avoid_: automatic access, silent login

**Autologin fallback**:
The screen shown in place of the login form when autologin fails on an installation without a credential login fallback; its only action is the autologin retry.
_Avoid_: autologin error page

**Credential login fallback**:
An installation option (config key `autoLoginCredentialFallback`): when autologin fails, the user gets the login form, plus the autologin retry, instead of the autologin fallback. A session opened through that form behaves as on an installation without autologin.
_Avoid_: fallback login, hybrid login

**Autologin retry**:
Running autologin again without reloading the page, offered wherever an autologin failure is shown.
_Avoid_: reload, retry login

**Backend token**:
The static credential of an installation, used for autologin. After autologin it is stored as the current credential and authorizes the installation's requests; it never expires.
_Avoid_: token (unqualified), API key, machine-to-machine token

**Session token**:
The expiring JWT a user receives after logging in with credentials.
_Avoid_: token (unqualified), auth token

**Trusted origin**:
An origin the authenticated axios instance sends the current credential to, and accepts a renewed session token from: the origin of `baseUri`, plus any origin the host app lists. Requests to any other origin go out without the credential.
_Avoid_: allowed domain, whitelisted host

**Smart login**:
A deprecated adapter over the login page, kept for the host apps that import it. It leaves the package at 1.0.0.
_Avoid_: new login, login v2

**Accessible login**:
The login page with stronger contrast, larger controls and, where the installation asks for it, the password reveal. Until 1.0.0 it is an installation option (config key `accessibleLogin`, off by default); from 1.0.0 it is the only look of the login page. It changes how the page looks and is operated, never how the user authenticates.
_Avoid_: new login, high-contrast theme, touch mode

**Password reveal**:
Showing the typed password in clear on the accessible login, at the user's request. The installation chooses (config key `passwordReveal`) whether it is excluded (the default), ends by itself after a fixed time, or lasts until the user hides the password. It always ends at a submit and when the page goes to the background.
_Avoid_: show password (as a concept), password toggle (that is one of its modes), unmasking

### Session

**Expiring session**:
A session that ends, with a logout, when its session token expires.
_Avoid_: normal session, standard session

**Session expired alert**:
The alert shown when a session ends because it expired: the session token runs out while the app is open, a stored session token has already expired, or a renewal brings no session token. The host app can supply its text or suppress it; the logout happens either way. Distinct from the invalid token alert (a corrupt session token, or one without an expiry) and from the axios error alerts.
_Avoid_: timeout alert, logout alert, session error

**Infinite session**:
A session kept alive by renewing the session token before it expires.
_Avoid_: persistent session, keep-alive

**Renewal lead time**:
How long before session token expiry an infinite session renews it (config key `timeDeducted`).
_Avoid_: time deducted, offset

**Heartbeat**:
The backend call that confirms the session is valid, returning the current user and a fresh token.
_Avoid_: ping, refresh call

**Stale heartbeat**:
A heartbeat whose response arrives after the session it was sent for has ended (a logout, or another login, while it was in flight). Its response is ignored: it neither restores nor ends a session, shows no alert and renews no session token.
_Avoid_: late heartbeat, old heartbeat

**Response token renewal**:
An installation option (config key `renewTokenFromResponse`, off by default): every successful backend response that carries a new session token replaces the current one, so the session lasts as long as the user keeps using the app. Independent of the session type: it lengthens an expiring session and runs alongside the heartbeat of an infinite session. It never replaces the backend token, which does not expire, and never applies before a session token exists; a session opened through the credential login fallback holds a session token, so it is renewed.
_Avoid_: sliding session, token refresh, auto-refresh

**Stored session**:
The current credential (session token or backend token) and the user, kept on the device so the session survives a reload. Every part of the package, and every host-app component that reads it through the package, sees the same copy: a renewal, a logout or a rejected credential reaches all of them at once, in every tab of the same browser. A session that ends in one tab, or is replaced by another user's, ends in every tab; a tab that is not signed in adopts a session opened in another tab only on reload. An unreadable stored value counts as no session.
_Avoid_: auth storage, session store (the name of the module, not of the concept), cache

**Landing page**:
The first private page a user reaches after login, bound to the user's id (config key `firstPrivatePath`).
_Avoid_: first private path, home, dashboard

**Host-app routes**:
The routes a host app declares itself instead of mounting the package routes. With them, the package's alerts, loading screen, modal and toasts appear only inside the package's default layout.
_Avoid_: custom routing, own router, manual routes

**Loading screen**:
The screen that covers the host app while something loads, login and autologin included. On the package routes it shows the logo of the login page, on host-app routes a spinner; a component of the host app replaces either.
_Avoid_: splash screen, entry loader, overlay (unqualified)

### Notifications

**Alert**:
The banner the package draws over the page to show a message of one of four kinds (danger, info, success, warning), raised through `useAlert`. The session expired alert and the axios error alerts are alerts.
_Avoid_: notification, banner (unqualified), popup

**Toast**:
A short-lived notification drawn in a corner of the page by the default layout. On mobile and tablet it replaces the alert when the installation enables toasts (config key `sileoToastEnabled`); a host app can also raise one directly, whatever that key says.
_Avoid_: snackbar, sileo (the library's name), popup

### Packaging

**Shared dependency**:
A package that the host app and thecore-auth must use as a single copy, because it carries a React context or state that has to be unique (the router, React itself). The host app gets it from its own install, never from a copy inside thecore-auth.
_Avoid_: provided dependency, peer (in prose)

**Internal dependency**:
A package thecore-auth uses for its own work. A second copy in the host app only costs weight; a host app that also uses it declares it itself, at the same major.
_Avoid_: bundled dependency

**Runtime dependency**:
Any package a host app installs because of thecore-auth: the shared dependencies, the internal dependencies, and all their transitive dependencies. devDependencies are not runtime dependencies, even when a runtime dependency is also listed among them. The audit and the licence check judge runtime dependencies only.
_Avoid_: production dependency, prod deps, dependencies (unqualified)

**Fresh resolution**:
The versions of the runtime dependencies a host app would get by installing thecore-auth today, resolved from its version ranges alone. The lockfile instead records the versions thecore-auth is developed and tested with; the two drift apart as new versions come out.
_Avoid_: fresh tree, latest versions (a range may exclude the latest), clean install

**Floor**:
The lowest version of a shared dependency that a host app may use. It rises when a security advisory affects it; an internal dependency has no floor.
_Avoid_: minimum version (unqualified), peer range (the range also says which majors are supported)

**Public API**:
Everything a host app can rely on without changing its code across minor and patch versions: every export of the package entry (re-exports included), the `config.json` keys, the CSS variables and the `setup-deploy` command. Breaking any part of it needs a new major version.
_Avoid_: exported API, surface, documented API

**Product component**:
An exported component written for a single downstream product, such as the SPOT RFID components for MyTrack. It stays on the 0.0.x line and leaves the package at 1.0.0: from 1.x it lives in that product's own code. A component any host app can use belongs to the package instead.
_Avoid_: specific component, custom component, SPOT RFID component (as a category)

**Deploy template**:
The GitLab CI pipeline and Docker files that `npx setup-deploy` copies into a host app (`.gitlab-ci.yml`, `installations/Dockerfile`, the compose files). It builds the host app on the Node version thecore-auth's toolchain uses, from the host app's committed lockfile, and serves it with nginx. Part of the public API through `setup-deploy`; a host app gets a newer template by re-running `npx setup-deploy`.
_Avoid_: deploy scripts, CI template (unqualified), pipeline

**Support period**:
How long a major version receives security fixes: five years from its first release, also after a newer major comes out. Published in `SECURITY.md`; extended if a downstream product is sold with a longer support commitment.
_Avoid_: LTS, end of life (EOL is the date the support period ends)

**Maintenance line**:
A version line older than the current one that still receives security fixes within its support period, published from its own branch under its own npm dist-tag. The first is the 0.0.x line, kept for the MyTrack versions that use autologin with the backend token.
_Avoid_: legacy branch, old version, LTS

**Version bump**:
A commit that changes the `version` of `package.json`. Only a version bump produces a new staged version, which becomes a published version with its GitHub Release once approved; any other change to `package.json` reaching `main` (a dependency update, an epic merge) publishes nothing.
_Avoid_: release commit, publish (a push is not a publish unless it bumps the version)

**Staged version**:
A version uploaded to npm that waits for the maintainer's approval: nobody can install it yet, so it does not count as published. Approving it publishes it; rejecting it discards it. Its GitHub Release stays a draft until the approval.
_Avoid_: pending release, pre-release (that is a published version), draft (a draft is the GitHub Release, not the npm version)

**Release evidence**:
The files attached to the GitHub Release of a published version that prove what was checked: the runtime SBOM, its sha256, the audit report, the licence report, the test report, the coverage summary and the VEX file the audit read, all produced or read by the run that published that version. Permanent, unlike the nightly evidence, which expires. The files are gathered in a draft before the version is published, and the Release becomes public only after it: a public Release therefore holds complete release evidence, while a draft counts as not released. Versions up to 0.0.238 carry no audit or licence report.
_Avoid_: release assets, artifacts (artifacts belong to one run and expire), incomplete release (say draft)

**Nightly evidence**:
The files each nightly check keeps to show what it checked that night, on the lockfile and on the fresh resolution: the runtime SBOMs, their sha256 and the audit and licence reports, plus the audit report of the floors, also when a check fails. It expires after 90 days; an SBOM itself does not expire, only this copy of it does.
_Avoid_: nightly SBOM (it is one of the files), release evidence (that belongs to a published version and is permanent)

**VEX statement**:
An entry of `vex.cdx.json` (CycloneDX VEX) that explains why an advisory on a runtime dependency does not affect thecore-auth: the advisory, the package, the analysis state, justification and detail, and an expiry date after which it must be reviewed again. Only a valid, unexpired statement lets the audit pass an advisory.
_Avoid_: exception, waiver, suppression
