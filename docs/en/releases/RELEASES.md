# Release Notes

## [0.2.0] — 2026-12-29

One change to a default behavior: a private page opened without a session now goes straight to the login
page, with no alert. No change to the public API, to the runtime dependencies or to the peer dependencies.

**To check in a host app:**
- **Raise the version by hand**: set `"thecore-auth": "^0.2.0"` in `package.json`. The range `^0.1.0`
  accepts only 0.1.x versions. No code change is needed.
- **If your tests or manuals mention "Non sei autorizzato"** on the way to the login page, update them.

### Changed
- **The "Non sei autorizzato" alert no longer appears.** `AuthPage` showed it when a user without a session
  opened a private page, for example from a bookmark or from a link after a logout. The user still arrives at
  the login page. The alert for an expired session ("Sessione scaduta") and the `axiosErrors.unauthorized`
  text for a 401 do not change.
  ([details](../changelog/2026-12-29-0.1.0-fix-remove-unauthorized-alert.md))

## [0.1.0] — 2026-12-28

A new look for the login page, on request, and several fixes to it for everyone. From this version
thecore-auth follows semver: new features ship as minors, and patches only fix. No change to the runtime
dependencies or to the peer dependencies.

**To check in a host app:**
- **Raise the version by hand, once**: set `"thecore-auth": "^0.1.0"` in `package.json`. A range such as
  `^0.0.242` never reaches 0.1.0. From then on the range accepts every 0.1.x fix, while a new minor stays
  your choice.
- **The loading screen looks different**: with `PackageRoutes` it now shows the logo of your login page
  instead of the spinner, and the loading props that styled the spinner are ignored there. To keep a loader
  of your own, pass it as `defaultComponent` of `LoadingProvider`.
- **If you use `SmartLogin`**, read
  [what changed](../pages/SmartLogin.md#what-changed-in-010): it now behaves as `Login`.
- **If you style the login card with your own classes**, look at it once on a phone: the card now grows with
  its content instead of cutting it off.

### Added
- **Accessible login** (`accessibleLogin: true` in `config.json`, off by default): stronger input borders,
  a more readable placeholder and larger controls. The button keeps the brand colors.
- **Show-password control** (`passwordReveal`), only with the accessible login. The default is `"never"`, no
  control; `"timed"` hides the password again after 10 seconds, `"toggle"` leaves it to the user. Keep it off
  on shared terminals.
- **Visual options of `Login`**: background image or color, solid or glass card, position of card and logo,
  divider and entrance animation. On the default routes pass them through `loginProps` of `PackageRoutes`.
- **`loaderProps` of `PackageRoutes`**: colors and text of the new loading screen.
- **`Input`** accepts autofill, capitalization and ref props.

### Changed
- **The loading screen shows the login logo by default** on the package routes.
- **Loading texts are in Italian** ("Caricamento...") unless you set your own, and screen readers announce
  them.

### Fixed
- **The login form works next to the autologin retry button**: after a failed autologin, a tap on a field or
  on the submit button could start autologin again.
- **The login card no longer cuts off the submit button** on small screens or with the keyboard open.
- **An alert appears when the server does not answer a login**, or answers without a session. Before, the
  form came back with no message. The text can be changed with the new optional key
  `axiosErrors.networkError`.
- **One login at a time**: a second submit is ignored while a login is running. After a failed login the
  focus returns to the form, and password managers recognize the fields.
- **The login page no longer flashes** before the landing page.
- **`Loader` stays visible during autologin**, fits phones and respects reduced motion.

### Deprecated
Both keep working on the 0.x line and leave at 1.0.0:
- **`SmartLogin`**: use `Login`, or `loginProps` of `PackageRoutes`. It logs one console warning per page
  load.
- **The CSS variables** `--height-card-form-landscape`, `--login-logo-landscape-width` and
  `--login-logo-landscape-max-width`: they already have no effect. No warning can detect an override in your
  CSS.

### Planned for 1.0.0
- **The accessible login becomes the only login page**, always on, and `accessibleLogin` leaves
  `config.json`. `passwordReveal` stays, with the same default. Set `accessibleLogin: true` now to try it.
- The removals above join the changes already announced. The README section
  [Upgrading to 1.0.0](../../../README.md#upgrading-to-100) lists each one with what to do.

### Support
- **Only the latest 0.x version receives fixes.** When 1.0.0 is released, the last 0.x version starts the
  maintenance line, now called 0.x instead of 0.0.x (see [`SECURITY.md`](../../../SECURITY.md)).

### Details
- [Next version 0.1.0, with semver on the 0.x line](../changelog/2026-12-28-0.0.242-docs-semver-from-0-1-0.md)
- [Impeccable for the team and a browser in the dev container](../changelog/2026-12-28-0.1.0-chore-impeccable-and-browser.md)
- [Login CSS variables without effect deprecated](../changelog/2026-12-28-0.1.0-docs-deprecate-login-css-variables.md)
- [Loading screen decisions (glossary, ADR 0018)](../changelog/2026-12-28-0.1.0-docs-loading-screen-decisions.md)
- [Decision to merge Smart login into Login (ADR 0018)](../changelog/2026-12-28-0.1.0-docs-unify-smart-login-decision.md)
- [Opt-in accessible login (accessibleLogin)](../changelog/2026-12-28-0.1.0-feature-accessible-login.md)
- [The loading screen shows the login logo by default](../changelog/2026-12-28-0.1.0-feature-default-logo-loader.md)
- [Loader in Italian, announced and readable on the accessible login](../changelog/2026-12-28-0.1.0-feature-loader-italian-accessible.md)
- [Visual options of Login, also from the default routes (loginProps)](../changelog/2026-12-28-0.1.0-feature-login-visual-options.md)
- [Password hidden by default, and one login page from 1.0.0](../changelog/2026-12-28-0.1.0-feature-password-reveal-never-default.md)
- [Configurable password reveal on the accessible login (passwordReveal)](../changelog/2026-12-28-0.1.0-feature-password-reveal.md)
- [Brand colors kept in the accessible login](../changelog/2026-12-28-0.1.0-fix-accessible-login-brand-button.md)
- [White button text in the accessible login](../changelog/2026-12-28-0.1.0-fix-accessible-login-colors.md)
- [Loader visible during autologin, announced, still with reduced motion, fits phones](../changelog/2026-12-28-0.1.0-fix-loader-autologin-visible.md)
- [Login card never cuts off the form](../changelog/2026-12-28-0.1.0-fix-login-card-cut-off.md)
- [Login page no longer flashes before the landing page](../changelog/2026-12-28-0.1.0-fix-login-flash-before-landing.md)
- [Login form usable again next to the autologin retry button](../changelog/2026-12-28-0.1.0-fix-login-form-covered-by-retry.md)
- [One login at a time, focus after a failure and autofill hints](../changelog/2026-12-28-0.1.0-fix-login-single-submit-focus.md)
- [Alert when a login gets no response or no session](../changelog/2026-12-28-0.1.0-fix-login-unanswered-alert.md)
- [SmartLogin becomes a deprecated adapter over Login](../changelog/2026-12-28-0.1.0-refactor-smart-login-adapter.md)

## [0.0.242] — 2026-12-23

The lowest `react-router-dom` a host app may use rises to 7.18.5: no change to the code or the runtime
dependencies we ship. Most host apps update with a normal install and no code change.

**To check in a host app:** if its `package.json` pins a `react-router-dom` older than 7.18.5, the
install fails with an ERESOLVE error. Remove `react-router-dom` from that `package.json` and import the
router from `thecore-auth`. In every other case npm updates the router by itself.

### Security
- **`react-router-dom` peer range from `^7.1.3` to `^7.18.5`**: the lowest 7.x with no known security
  advisory. The old range let a host app run versions with known ones, among them an open redirect in
  `<Link>` and `useNavigate` and a slow-regex denial of service in route matching.
- **The lowest versions are checked every night**: the nightly check now also audits `react`, `react-dom`
  and `react-router-dom` at the lowest version a host app may use, so a new advisory on them is noticed
  even when the newest versions are not affected.

### Details
- [Raise the react-router-dom peer floor to ^7.18.5](../changelog/2026-12-23-0.0.241-chore-router-peer-floor.md)
- [Nightly audit of the floors of the shared dependencies](../changelog/2026-12-23-0.0.241-feature-nightly-floor-audit.md)

## [0.0.241] — 2026-12-22

Documentation only: no change to the code, the public API, the runtime dependencies or the peer
dependencies. Host apps update with a normal install and no code change.

### Added
- **Quality metrics in the README**: test coverage, number of tests, minified size and npm provenance,
  in English, Italian and Spanish. The table names the version it was measured on, and is measured
  again for every release.

### Changed
- **The figures are checked before a version reaches npm**: tests and coverage in the README are
  compared with the evidence in the GitHub Release before the maintainer approves the version.

### Details
- [Quality metrics in the README, refreshed at every version bump](../changelog/2026-12-22-0.0.240-feature-readme-quality-metrics.md)
- [Record that npm emails the maintainer about a staged version](../changelog/2026-12-22-0.0.240-docs-adr-0017-staged-email.md)

## [0.0.240] — 2026-12-22

Only the way the package reaches npm changes: no change to the code, the public API, the runtime
dependencies or the peer dependencies. Host apps update with a normal install and no code change.

### Changed
- **Every version waits for the maintainer's approval**: the publish workflow uploads the version to
  npm, where nobody can install it until the maintainer approves it with 2FA. The GitHub Release
  becomes public only after the approval, once npm serves the same package that was uploaded.

### Security
- **No npm token any more**: npm recognises the publish workflow by its GitHub identity (trusted
  publishing), so there is no secret that could be stolen to publish a version. A stolen GitHub account
  alone cannot reach host apps.
- **The code of the development dependencies runs apart** from the job that can upload to npm. The
  package keeps its provenance: `npm audit signatures` checks it as before.

### Details
- [Publish to npm with trusted, staged publishing](../changelog/2026-12-22-0.0.239-feature-npm-trusted-publishing.md)

## [0.0.239] — 2026-12-22

Supply-chain checks and release evidence only: no change to the code, the public API, the runtime
dependencies or the peer dependencies. Host apps update with a normal install and no code change.

### Added
- **Two more files on every GitHub Release**: the audit report, with the advisories found and the VEX
  statements applied, and the licence report, with the licence and verdict of every runtime
  dependency. Both are JSON, and a Release now carries seven files. Earlier Releases stay as they are.
- **A nightly check on what host apps install today**: besides our lockfile, the check now judges the
  versions npm resolves from our ranges, so an advisory or a licence change inside them is noticed
  even when our lockfile is not affected. The files of each night are kept for 90 days.

### Changed
- **The evidence comes before the package**: the GitHub Release is prepared as a draft with all its
  files, then the version is published to npm, then the Release becomes public.

### Security
- **Every GitHub Action is pinned to a full commit SHA**, so a moved tag cannot run other code in the
  workflow that publishes the package, which now installs exactly the lockfile (`npm ci`).
- **The vulnerability handling procedure names the CRA contact**, by role: for an actively exploited
  vulnerability or a severe incident, the maintainer forwards the report to them within 24 hours of
  becoming aware. See
  [Vulnerability handling](../security/vulnerability-handling.md).

### Details
- [Audit and licence reports attached to every Release](../changelog/2026-12-22-0.0.239-feature-supply-chain-json-reports.md)
- [Draft the Release before npm publish, with safe re-runs](../changelog/2026-12-22-0.0.239-feature-draft-first-publish.md)
- [Nightly evidence kept 90 days and supply-chain issue assigned](../changelog/2026-12-22-0.0.239-feature-nightly-evidence.md)
- [Nightly check on the fresh resolution](../changelog/2026-12-22-0.0.239-feature-nightly-fresh-resolution.md)
- [Actions pinned by commit SHA and publish from npm ci](../changelog/2026-12-22-0.0.239-chore-pin-actions-npm-ci.md)
- [CRA contact in the vulnerability handling procedure](../changelog/2026-12-22-0.0.239-docs-cra-contact-procedure.md)

## [0.0.238] — 2026-12-22

Two new generic components, and the last deprecations announced before 1.0.0. No change to the
runtime dependencies or to the peer dependencies: host apps update with a normal install and no code
change. Everything deprecated here keeps working on the 0.0.x line and logs one console warning per
page load when used; on the 0.0.x line additions ship as patches (ADR 0009 applies semver from 1.0.0).

### Added
- **`AppHeader`**: a header with a logo, a page title and logout and back buttons, all driven by
  props. It draws no logo by default and never shows the logout button in a backend token session.
- **`RangeCard`**: a card with a range slider and a save button.
- **`ConfigFileReaderAllBrowser` texts as props** (`title`, `iosHint`, `buttonLabel`), so a host app
  can show them in its own language. Without them the texts are the same as before.

### Deprecated
All of these leave the package at 1.0.0 (ADR 0014, ADR 0016):
- **`Header`** and the **`showHeaderButton`** config key: use `AppHeader`. The key warns when it is
  present, whatever its value.
- **`CardInputRange`**: use `RangeCard`.
- **`ConfigFileReader`**: use `ConfigFileReaderAllBrowser`.
- **`CardInputTag`** and **`InputGroup`**: no replacement in thecore-auth, copy them into your app.
- **The CSS variables** `--color-spot-rfid-input-border`, `--shadow-spot-rfid-input` and
  `--shadow-spot-rfid-error`: they leave with `InputGroup`. No warning can detect an override in your
  CSS.
- **`fetchAxiosConfig` without the config**: pass `{ config: useConfig() }` as its fifth argument. At
  1.0.0 it no longer reads `/config.json`, and a call without the config logs an error and returns
  `undefined`. Host apps that use `createAxiosInstances` have nothing to do.

### Planned for 1.0.0
- The removals above join the changes already announced (`tokenLog`, `trustedOrigins`, `sileo` and
  `ua-parser-js`). The README section [Upgrading to 1.0.0](../../../README.md#upgrading-to-100) lists
  each one with what to do; every step can be taken today.

### Development
- `@testing-library/jest-dom` 8, `globals` 17, `vite` 8.4.4 and `react-router-dom` 7.18.8, all
  development only.

### Details
- [AppHeader in the core; Header and showHeaderButton deprecated](../changelog/2026-12-21-0.0.238-feature-app-header.md)
- [RangeCard in the core; CardInputRange deprecated](../changelog/2026-12-21-0.0.238-feature-range-card.md)
- [ConfigFileReaderAllBrowser texts as props; ConfigFileReader deprecated](../changelog/2026-12-21-0.0.238-feature-config-file-reader-texts.md)
- [CardInputTag, InputGroup and the SPOT RFID CSS variables deprecated](../changelog/2026-12-21-0.0.238-feature-deprecate-spot-rfid-inputs.md)
- [Core components moved out of the product folders](../changelog/2026-12-21-0.0.238-refactor-move-core-components-out-of-product-folders.md)
- [fetchAxiosConfig warns that 1.0.0 requires the config](../changelog/2026-12-22-0.0.237-feature-announce-axios-config-required.md)
- [jest-dom 8 and globals 17](../changelog/2026-12-22-0.0.237-chore-bump-jest-dom-8-globals-17.md)
- [Dev group bump](../changelog/2026-12-22-0.0.237-dependabot-npm_and_yarn-dev-96f8ead705.md)

## [0.0.237] — 2026-12-21

Documentation only: no change to the code, the runtime dependencies or the peer dependencies. Host
apps update with a normal install and no code change. The README now says, in one place, what 1.0.0
will ask of them, so they can prepare on the 0.0.x line.

### Planned for 1.0.0
- **`sileo` and `ua-parser-js` become optional peer dependencies** (ADR 0013): npm will no longer
  install them with thecore-auth. A host app that uses toasts (`sileoToastEnabled: true`, or
  `useToast`) adds `sileo` to its `package.json`; one that uses `useDevice`, or toasts without
  `customDeviceType`, adds `ua-parser-js`. Adding them today does no harm.
- The other 1.0.0 changes were announced in 0.0.231 and are unchanged: `tokenLog` is removed, and a
  missing `trustedOrigins` means `[]`. `backendToken` and autologin do not change in 1.0.0.
- Every change, with what to do, is in the new README section
  [Upgrading to 1.0.0](../../../README.md#upgrading-to-100).

### Docs
- **New "Upgrading to 1.0.0" section** in the README and its Italian and Spanish translations,
  including the 0.0.x maintenance line for host apps that cannot upgrade.

### Details
- [Announce the host-app changes planned for 1.0.0](../changelog/2026-12-21-0.0.236-docs-announce-1-0-0-changes.md)

## [0.0.236] — 2026-12-21

No change to the runtime dependencies or to the peer dependencies: host apps update with a normal
install and no code change. The public API only gains one optional setting of `fetchAxiosConfig`;
on the 0.0.x line additions ship as patches (ADR 0009 applies semver from 1.0.0). Host apps that
deploy with `setup-deploy` should re-run `npx setup-deploy` to get the new deploy template, and
must commit their `package-lock.json` (see below).

### Added
- **`fetchAxiosConfig` can use the effective config.** Pass `{ config: useConfig() }` in its fifth
  argument and an instance created directly follows the device config too. Without it, nothing
  changes: it reads the bundled `/config.json` as before.

### Changed
- **Session synced across tabs.** A logout, an expiry, a 401 or a renewal in one tab now reaches the
  other tabs of the same browser: a tab no longer keeps showing a private page after the user signed
  out elsewhere. A session ended in another tab logs this tab out without an alert; on an autologin
  installation autologin runs again. No new export, prop or config key.
- **Deploy template on Node 26 with `npm ci`.** The GitLab CI template of `setup-deploy` now builds
  the host app in a `bundle` job on `node:26-alpine` (the `NODE_IMAGE` variable) with `npm ci`,
  instead of the Node version Alpine happened to ship and a fresh `npm install`. The `build` job only
  puts `dist/` in an `nginx:1.30-alpine` image; the `deploy` job works as before. The template no
  longer deletes `package-lock.json`, so the host app must commit it. Re-run `npx setup-deploy` to
  update `.gitlab-ci.yml` and `installations/Dockerfile`.

### Fixed
- **Device config in authenticated requests.** Login, heartbeat and the instances of
  `createAxiosInstances` now use the effective config: a device config that sets `baseUri`,
  `axiosErrors` or `trustedOrigins` applies to them, and a device config alone is enough to log in.
- **Credential login fallback sessions are renewed.** On an autologin installation, a session opened
  through the credential login fallback was never renewed from responses; it now behaves as on an
  installation without autologin.
- **One stored session for every component.** A mounted component now sees a renewal, a logout or a
  401 handled elsewhere, and an unreadable stored token no longer makes every request throw.
- **Reserved config keys.** A bundled `config.json` can no longer pose as a value the package
  computes (such as `sessionKey`), as already happened for the device config (ADR 0006).
- **Alert timer cancelled on unmount.** The 50 ms banner timer of `AlertProvider` is now cancelled
  when the provider unmounts, so a host-app test that raises an alert last no longer fails with
  `window is not defined` on Node 24 and later. Host apps can drop their workaround of waiting for
  the alert delay at the end of each test file.

### Development
- **Toolchain on Node 26.** The dev container and the CI workflows moved to Node 26, the current
  Active LTS; the toolchain follows Node's Active LTS and is reviewed every October (ADR 0015). The
  package still declares no `engines`.

### Details
- [Axios uses the effective config](../changelog/2026-12-21-0.0.235-fix-axios-effective-config.md)
- [Session token classification](../changelog/2026-12-21-0.0.235-refactor-session-token-classification.md)
- [Stored session store](../changelog/2026-12-21-0.0.235-refactor-stored-session-store.md)
- [Device config overlay](../changelog/2026-12-21-0.0.235-refactor-device-config-overlay.md)
- [Cross-tab session sync](../changelog/2026-12-21-0.0.235-feature-cross-tab-session-sync.md)
- [Alert banner timer](../changelog/2026-12-21-0.0.235-fix-alert-cancel-banner-timer.md)
- [Toolchain on Node 26](../changelog/2026-12-21-0.0.235-chore-toolchain-node-26.md)
- [Deploy template on Node 26](../changelog/2026-12-21-0.0.235-fix-deploy-template-node-26.md)

## [0.0.235] — 2026-12-21

No change to the public API, to the runtime dependencies or to the peer dependencies: host apps
update with a normal install and no code change. Host apps with the recommended setup download
about 140 kB less JavaScript at startup.

### Changed
- **Toast library and device detection load on demand.** `sileo` (with `motion`) and `ua-parser-js`
  were in the initial JavaScript of every host app, even with toasts disabled. They now load in a
  chunk of their own: at startup when `sileoToastEnabled` is on, otherwise on the first `useToast`
  call or the first mobile toast. Alerts keep their order while the chunk loads. If it fails to
  load, alerts fall back to the banner, so none is lost (session expired and axios errors
  included). `useToast` and `useDevice` keep their documented behavior. Host apps need a bundler
  that splits dynamic imports (Vite, webpack); PWAs precache the extra chunk, which
  `vite-plugin-pwa` does by default. See ADR 0013.
- **Lighter SVG assets.** The default logo and the default favicon now share one copy of the
  MyWarehouse icon, and the login background is inlined in the CSS without base64. The icons look
  the same.

### Fixed
- **Publish workflow.** A push to `main` that changed `package.json` without a version bump ended red
  while trying to create a GitHub Release that already existed: it now skips that step. A Release
  left with partial release evidence (for example after a failed upload) now fails the workflow
  instead of ending green.

### Development
- **Size budget in CI.** Every PR toward `main` fails when the initial chunk of the recommended setup
  or the CSS goes over the budget in `size-budget.json`, so a dependency cannot slip back into the
  initial chunk unnoticed.
- **Lint with zero warnings.** The hooks of the seven contexts moved to their own files, with the
  same names exported by the package, and `npm run lint` now fails on any warning.
- **Faster, order-independent tests.** The jsdom tests build jsdom once per worker instead of once
  per file, and two test files no longer depend on the order of their tests.
- **Version bump order.** The agent guide puts the release notes, translations and version number on
  `main` before the version commit.

### Details
- [Toast library on demand](../changelog/2026-12-17-0.0.235-feature-toast-library-on-demand.md)
- [Alert and device detection on demand](../changelog/2026-12-17-0.0.235-feature-alert-device-on-demand.md)
- [Optimized SVG assets](../changelog/2026-12-17-0.0.235-feature-optimize-svg-assets.md)
- [Size budget check](../changelog/2026-12-17-0.0.235-chore-size-budget-check.md)
- [Publish skips an existing Release](../changelog/2026-12-21-0.0.234-fix-publish-skip-existing-release.md)
- [Publish fails on partial release evidence](../changelog/2026-12-21-0.0.234-fix-publish-partial-release-evidence.md)
- [Lint with zero warnings](../changelog/2026-12-17-0.0.234-refactor-lint-warnings-zero.md)
- [Test pool vmForks](../changelog/2026-12-17-0.0.234-chore-test-pool-vmforks.md)
- [Test order independence](../changelog/2026-12-17-0.0.234-fix-test-order-independence.md)
- [Version bump order](../changelog/2026-12-17-0.0.234-docs-version-bump-order.md)

## [0.0.234] — 2026-12-17

No change to the public API, to the runtime dependencies or to the peer dependencies: host apps
update with a normal install and no code change. The code shipped in the package is the same as in
0.0.233. This release only updates the agent guide.

### Docs
- **Tech stack in the agent guide.** `AGENTS.md` §3 now lists the current majors (Vite 8,
  ESLint 10, Node 24, Vitest 5, jsdom 31), with `package.json` as the source of truth for exact
  versions. It also separates the host-app peer dependencies (React 19, React Router 7) from the
  build and development tools: Vite is a development dependency and never reaches the host app.
  The Italian and Spanish translations of `AGENTS.md` are synced.

### Details
- [AGENTS.md tech stack refresh](../changelog/2026-12-17-0.0.233-docs-agents-tech-stack-refresh.md)

## [0.0.233] — 2026-12-17

No change to the public API, to the runtime dependencies or to the peer dependencies: host apps
update with a normal install and no code change. The code shipped in the package is the same as in
0.0.232. This release moves the development toolchain to its current majors.

### Changed
- **Node 24 for development, CI and publish.** The devcontainer and the four GitHub workflows run
  on Node 24 (active LTS until April 2028), which bundles npm 11. `package.json` declares no
  `engines`: host apps on Node 22 keep installing the package without warnings.
- **Test and lint toolchain.** jsdom 31, vitest and `@vitest/coverage-v8` 5, eslint and
  `@eslint/js` 10. `eslint-plugin-react` is removed: it does not support eslint 10, and eslint 10
  already tracks JSX references for unused imports and undefined components. Development
  dependencies only; coverage stays at 100% under the same thresholds.

### Fixed
- **Runtime SBOM on npm 11.** npm 11 no longer writes the package path in its SBOM, so the runtime
  SBOM came out empty and the licence check passed on zero packages. The SBOM now matches packages
  by name and version, and fails if any runtime dependency of the lockfile is missing from it.

### Docs
- **Threat model.** The `Dashboard` console gap is listed as fixed: #386 was fixed in 0.0.231, and
  `Dashboard` is safe to use in production.

### Details
- [Node 24 toolchain](../changelog/2026-12-16-0.0.233-chore-node-24-toolchain.md)
- [Runtime SBOM on npm 11](../changelog/2026-12-17-0.0.233-fix-runtime-sbom-npm11.md)
- [jsdom 31](../changelog/2026-12-17-0.0.233-chore-jsdom-31.md)
- [vitest 5](../changelog/2026-12-17-0.0.233-chore-vitest-5.md)
- [eslint 10](../changelog/2026-12-17-0.0.233-chore-eslint-10.md)
- [Threat model: Dashboard gap closed](../changelog/2026-12-17-0.0.232-docs-threat-model-dashboard-gap-closed.md)

## [0.0.232] — 2026-12-16

No change to the public API, to the runtime dependencies or to the peer dependencies: host apps
update with a normal install and no code change. The code shipped in the package is the same as in
0.0.231.

### Security
- **Test toolchain.** `vitest` and `@vitest/coverage-v8` move to 4.1.12, which fixes two moderate
  advisories in `@vitest/mocker` (Dependabot alerts #115 and #132); `@testing-library/user-event`
  moves to 14.6.15. Development dependencies only.

### CI
- **Licence check on an impossible expiry date.** A licence policy exception whose `expires` looks
  like a date but does not exist (e.g. `2999-13-45`) is now rejected with a clear message and exit
  code 2, instead of crashing the script.

### Details
- [vitest 4.1.12 and user-event 14.6.15](../changelog/2026-12-15-0.0.232-dependabot-npm_and_yarn-dev-e62a6a9934.md)
- [Licence check invalid expiry date](../changelog/2026-12-16-0.0.232-fix-licence-check-invalid-expiry-date.md)

## [0.0.231] — 2026-12-15

First phase of the road to 1.0.0 and the EU Cyber Resilience Act (CRA readiness). No breaking
change: host apps update with a normal install and no code change. One runtime dependency changes
major version (`jwt-decode` 3 → 4), with the same behavior for host apps.

### Added
- **Trusted origins for the authenticated axios instance (opt-in).** A new `trustedOrigins` key in
  `config.json` lists the origins that may receive the session token. When the key is present, the
  `Authorization` header is removed from every request to any other origin (the call still goes out,
  unauthenticated), and a renewed token is accepted only from a trusted origin. When the key is
  absent nothing changes. It becomes the default at 1.0.0: see the README.
- **Security policy.** New `SECURITY.md` (EN, IT, ES) with how to report a vulnerability, the
  response times and the support period, plus a written vulnerability-handling procedure, including
  the CRA Art. 14 reporting path.
- **Threat model and README Security section.** The risks thecore-auth accepts for now, the ones it
  mitigates, and what each asks of host apps; an explicit warning that `backendToken` is public.
- **VEX file on every Release.** The GitHub Release now also carries
  `thecore-auth-X.Y.Z.vex.cdx.json`, the fifth release evidence file.

### Changed
- **The session token is never written to the console.** Neither the session token nor the backend
  token is printed anymore, whatever `tokenLog` and `isDebug` say, and failed requests (login,
  heartbeat, autologin, the `Dashboard` users list) no longer log the whole axios error, which
  carried the `Authorization` header.
- **`jwt-decode` 4.** Session expiry, logout, the invalid token alert and renewal behave as before.
  `jwt-decode` 4 needs Node 18 or later in the host app's build.

### Deprecated
- **`tokenLog`.** It still loads but has no effect and logs one warning per page load. It is removed
  in 1.0.0: delete it from `config.json`.

### CI
- **Runtime audit at every severity.** Publishing stops on any runtime advisory, low and moderate
  included, unless the reviewed VEX file explains why it does not apply, with an expiry date.
- **Protected `main`.** A versioned GitHub ruleset requires a pull request and a green `test` check;
  only the admin's version bump bypasses it.

### Internal
- **Minor and major bump scripts.** `npm run increment-version:minor` and
  `npm run increment-version:major` (the major asks for confirmation) join the patch script.

### Details
- [Trusted origins](../changelog/2026-12-15-0.0.231-feature-trusted-origins.md)
- [Never log the session token](../changelog/2026-12-15-0.0.231-fix-never-log-session-token.md)
- [Dashboard console token](../changelog/2026-12-15-0.0.231-fix-dashboard-console-token.md)
- [jwt-decode 4](../changelog/2026-12-15-0.0.231-chore-jwt-decode-4.md)
- [Audit at every severity and VEX](../changelog/2026-12-15-0.0.231-feature-audit-every-severity-vex.md)
- [Minor and major bump scripts](../changelog/2026-12-15-0.0.231-feature-minor-major-bump-scripts.md)
- [Main ruleset](../changelog/2026-12-15-0.0.231-chore-main-ruleset.md)
- [Security policy](../changelog/2026-12-15-0.0.231-docs-security-policy.md)
- [Threat model](../changelog/2026-12-15-0.0.231-docs-threat-model.md)

## [0.0.230] — 2026-12-14

No change to the public API, to the runtime dependencies or to the peer dependencies: host apps
update with a normal install and no code change. The code shipped in the package is the same as in
0.0.229.

### Added
- **Release evidence on every published version.** The GitHub Release `vX.Y.Z` now carries four
  files: the runtime SBOM `thecore-auth-X.Y.Z.cdx.json`, its `.sha256` checksum, the JUnit test
  report and the coverage summary of the publish run. Check a downloaded SBOM with
  `sha256sum -c thecore-auth-X.Y.Z.cdx.json.sha256`. See the new "Release evidence" section of the
  README.

### CI
- **Stricter publish run.** Before `npm publish` the workflow verifies the SBOM, audits the runtime
  dependencies, checks their licences, and runs lint and the tests with the 100% coverage
  thresholds, the same checks every pull request passes. A red check stops the run and nothing
  reaches npm. If the Release step fails after the publish, re-running the workflow skips
  `npm publish` and only builds the Release.
- **Evidence on pull requests.** Every pull request toward `main` gets a test-report artifact, a
  job summary with test counts and coverage, and a verified runtime SBOM, so a broken SBOM shows up
  before the release instead of while publishing.

### Internal
- **More reliable test suite under load.** The integration tests that mount the full provider tree
  and the script tests that run npm or load ESLint get a 20 s timeout budget (unit tests keep the
  5 s default); the provider-tree tests warm up once before running. The Alert close-button test no
  longer races the alert's own close timeout.

### Details
- [Release evidence on pull requests](../changelog/2026-12-14-0.0.230-feature-pr-release-evidence.md)
- [Release evidence on published versions](../changelog/2026-12-14-0.0.230-feature-publish-release-evidence.md)
- [Provider-tree test timeouts](../changelog/2026-12-14-0.0.230-fix-provider-tree-test-timeouts.md)
- [Alert close-button test](../changelog/2026-12-14-0.0.230-fix-alert-close-test-fake-timers.md)
- [Script test timeouts](../changelog/2026-12-14-0.0.230-fix-script-test-timeouts.md)

## [0.0.229] — 2026-12-14

No change to the public API, to the runtime dependencies or to the peer dependencies: host apps
update with a normal install and no code change.

### Changed
- **`useViewportHeight` returns the real height from the first render.** With
  `{ getValues: true }`, the first render already returns the measured `height` and `vh`; before,
  it returned `{ height: 0, vh: 0 }` until the first effect ran. A host app that showed a
  placeholder while `height` was `0` no longer sees that frame. The `--vh` CSS variable behaves as
  before.
- **Fewer renders in `Modal`, `Loader` and `SwitchRadio`.** They update their internal state during
  render instead of in an effect: the modal and the loader overlay appear one render earlier, with
  the same animations, focus handling and timings.
- **`useEnvironmentInfo` ignores a storage estimate that arrives after unmount**, so no state update
  or log happens on an unmounted component.

### Internal
- The React Compiler lint rules of `eslint-plugin-react-hooks` 7 are errors again: `src/` is aligned
  with them. The authentication flow (autologin, fallback, session timers) is unchanged.

### Details
- [Align src/ with the React Compiler lint rules](../changelog/2026-12-14-0.0.228-refactor-react-compiler-lint-rules.md)

## [0.0.228] — 2026-12-14

No change to the public API, to the runtime dependencies or to the peer dependencies: host apps
update with a normal install and no code change.

### Changed
- **The package is built with Vite 8.** The bundles now come from Rolldown, the new Vite bundler.
  The exports, the externals and the browser target are the same as in 0.0.227: the target is
  pinned to the Vite 6 default, so apps on older WebViews (RFID terminals) keep working. The CSS
  keeps every vendor prefix it had and gains a few more (`-webkit-appearance`, `-moz-appearance`,
  file-upload button), so `thecore-auth.css` grows from about 70 kB to 78 kB.
- **Toolchain updates for the library's own development.** Weekly Dependabot updates (Tailwind
  4.3.5, vitest 4.1.11 and the other development tools) and the major updates: vite-plugin-svgr 5,
  eslint-plugin-react-hooks 7 (React Compiler rules as warnings), GitHub Actions checkout and
  setup-node v7. The unused `@types/react` packages are removed. None of these ship in the package.

### CI
- **Lint runs in CI** on every pull request toward `main`, next to the tests.
- **First publish on setup-node v7**, which no longer sets a placeholder npm token: this release
  is the first real check of the publish workflow on it.

### Details
- [Vite 8 with plugin-react 6 and a pinned browser target](../changelog/2026-12-14-0.0.228-chore-vite-8.md)
- [vite-plugin-svgr 5](../changelog/2026-12-14-0.0.228-chore-vite-plugin-svgr-5.md)
- [eslint-plugin-react-hooks 7](../changelog/2026-12-14-0.0.228-chore-react-hooks-7.md)
- [Actions checkout and setup-node v7](../changelog/2026-12-14-0.0.228-chore-actions-v7.md)
- [Remove the unused React type packages](../changelog/2026-12-14-0.0.228-chore-remove-react-types.md)
- [Lint in CI](../changelog/2026-12-14-0.0.228-chore-ci-lint.md)
- [Library build test without public/](../changelog/2026-12-14-0.0.228-fix-library-build-test-without-public.md)
- [How a major Dependabot PR joins an epic](../changelog/2026-12-14-0.0.228-docs-dependabot-major-epic.md)
- [Dependabot dev group update](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-dev-612cbbecc8.md)
- Dependabot security updates of development tools:
  [cross-spawn](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-cross-spawn-7.1.2.md),
  [undici](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-undici-7.30.5.md),
  [vite 6.4.6](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-vite-6.4.6.md),
  [@babel/core](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-babel-core-7.29.19.md),
  [vitest](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-vitest-4.1.11.md),
  [@humanfs/node](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-humanfs-node-0.16.8.md),
  [minimatch](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-minimatch-3.1.5.md),
  [flatted](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-flatted-3.6.1.md),
  [js-yaml](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-js-yaml-4.3.3.md),
  [brace-expansion](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-brace-expansion-1.1.22.md)

## [0.0.227] — 2026-12-14

### Security
- **axios updated past its runtime advisories.** The package now requires `axios` `^1.22.0`
  (was `^1.7.9`), which removes the high advisories in axios and in its `form-data` dependency.
  Host apps get it with a normal install; no code change on their side.
- **Update the router in your app.** The peer range of `react-router-dom` stays `^7.1.3`, so no
  host app is forced to upgrade, but router versions before 7.18.7 carry high advisories
  (react-router and `turbo-stream`). The library is now tested with 7.18.7: we recommend
  `npm install react-router-dom@^7.18.7` in every host app.

### Changed
- **`ua-parser-js` is back on the MIT-licensed 1.x line.** Version 2.x, used until 0.0.226, is
  licensed AGPL-3.0-or-later and ended up in every host app through `useDevice`. The library now
  uses 1.0.42 (MIT). The value returned by `useDevice` is unchanged: the few names that 1.x reports
  differently (`macOS`, `Chrome OS`, `Mobile Chrome`, `Mobile Firefox`) are mapped back to the
  previous form.
- **`@tailwindcss/vite` is no longer installed by thecore-auth.** It was listed as a dependency
  although the library never uses it: it brought the whole vite build chain into host apps. If
  your app uses `@tailwindcss/vite` in its own `vite.config`, it must declare it in its own
  `package.json` (the apps checked on 2026-12-11 already do).
- **sileo 0.1.6.** The toast library is updated; toasts look exactly as before, dark mode included,
  because no toast theme is set.

### Supply-chain checks
- **Every published version is now checked and traceable.** Before publishing, the runtime
  dependencies are audited (high and critical advisories) and their licences are checked against
  an allowlist; a failure stops the publish. Each version is published with npm provenance and gets
  a GitHub Release with the SBOM (`sbom.cdx.json`) of its runtime dependencies.
- **Ongoing checks.** A nightly run on `main` opens an issue labelled `supply-chain` when a new
  advisory or licence problem appears, pull requests get a non-blocking report, and Dependabot
  proposes updates every Monday. The decisions are recorded in ADR 0007.

### Details
- [ua-parser-js MIT licence](../changelog/2026-12-11-0.0.226-fix-ua-parser-js-mit-licence.md)
- [@tailwindcss/vite to devDependencies](../changelog/2026-12-11-0.0.226-chore-tailwind-vite-dev-dependency.md)
- [Licence check](../changelog/2026-12-11-0.0.226-feature-licence-check.md)
- [Weekly Dependabot updates](../changelog/2026-12-11-0.0.226-chore-dependabot-weekly-updates.md)
- [Supply-chain report on pull requests](../changelog/2026-12-11-0.0.226-chore-supply-chain-pr-report.md)
- [Publish gates, provenance and GitHub Release](../changelog/2026-12-11-0.0.226-chore-publish-provenance-release.md)
- [Nightly supply-chain run](../changelog/2026-12-11-0.0.226-chore-nightly-supply-chain-run.md)
- [ADR 0007 supply-chain checks](../changelog/2026-12-11-0.0.226-docs-adr-supply-chain-checks.md)
- [axios and react-router runtime advisories](../changelog/2026-12-11-0.0.226-fix-unblock-runtime-advisories.md)
- [sileo 0.1.6 without a toast theme](../changelog/2026-12-13-0.0.226-chore-sileo-0-1-6-no-theme.md)

## [0.0.226] — 2026-12-11

### Documentation
- **Code comments are now in Italian.** Every comment in the repository (library source, tests,
  scripts, git hooks, config, CI and deploy templates) is written in Italian; technical terms and
  identifiers stay in English. Tool directives (`eslint-disable…`, `v8 ignore…`,
  `secret-check: allow`) are unchanged. No code change: the library behaves exactly as in 0.0.225.
  If you use the `setup-deploy` templates, their comments are now Italian too; re-running
  `setup-deploy` is not needed.

### Details
- [Code comments in Italian](../changelog/2026-12-11-0.0.225-docs-italian-code-comments.md)

## [0.0.225] — 2026-12-11

### Fixed
- **A heartbeat answered after logout no longer brings the session back.** With `infiniteSession`,
  a heartbeat still in flight when the user logged out wrote the renewed token back to the device,
  so the next person on a shared device could find the previous user logged in. A heartbeat
  response (or error) now counts only if the session it was sent for is still the current one:
  after a logout or a new login it is ignored.
- **A late heartbeat no longer disturbs the new session.** Even when ignored, a stale heartbeat
  still went through the axios interceptors: a `401` logged out the new user (with an alert), and
  with `renewTokenFromResponse` its renewed token could replace the new session's token. The
  heartbeat's responses now skip every interceptor side effect when their session has ended.
  Requests of the host app are unchanged.
- **Safer deploy job in the `setup-deploy` GitLab CI template.** The deploy host's SSH key is now
  verified when you set the new optional CI/CD variable `SSH_KNOWN_HOSTS` (output of
  `ssh-keyscan`); without it the job works as before and prints a warning. The registry password
  no longer appears in the command line on the deploy host. Run `setup-deploy` again to get the new
  template.

### Documentation
- **Use the authenticated axios instance only toward trusted backends.** It sends the session token
  to any URL it is given and, with `renewTokenFromResponse`, accepts a renewed token from any
  response. For third-party URLs use a plain `axios.create()`. No code change.

### Details
- [Heartbeat response after logout](../changelog/2026-12-10-0.0.224-fix-heartbeat-after-logout.md)
- [Stale heartbeat and axios interceptors](../changelog/2026-12-11-0.0.224-fix-stale-heartbeat-interceptors.md)
- [Deploy job SSH host key and registry password](../changelog/2026-12-11-0.0.224-fix-deploy-ssh-host-key-registry-password.md)
- [Authenticated axios toward trusted backends](../changelog/2026-12-11-0.0.224-docs-authenticated-axios-trusted-backends.md)

## [0.0.224] — 2026-12-10

### Fixed
- **Session expired alert text from code, on every path.** `getSessionExpiredMessage` (added in
  0.0.221) only decided the alert of the expiring-session timer. It now also decides the alert shown
  when a stored session token has already expired on reload (either session mode) and when the
  heartbeat of an infinite session returns no session token. Without the prop nothing changes
  (`Sessione scaduta`); with it, these two alerts show your text, or none if it returns `null` or
  `''`. The logout happens either way.

### Details
- [Session expired alert text on every path](../changelog/2026-12-10-0.0.223-fix-session-expired-alert-all-paths.md)

## [0.0.223] — 2026-12-10

### Documentation
- **Showing alerts with your own routes.** A host app that declares its own routes instead of
  mounting `PackageRoutes` saw no thecore-auth alerts (401, session expired, axios errors):
  `DefaultLayout` is the only component that draws the alert, the loading overlay, the modal and
  the mobile toasts. The new section "Using your own routes" (README, `DefaultLayout` reference)
  shows how to use `DefaultLayout` as a layout route, or how to mount `<Alert />` and `<Loading />`
  by hand. No code change.

### Details
- [Host-app routes alert docs](../changelog/2026-12-10-0.0.222-docs-host-app-routes-alerts.md)

## [0.0.222] — 2026-12-10

### ⚠️ Breaking
- **`closeModal` now resets the custom header, footer and cancel callback.** Values set with
  `setHeaderContent`, `setFooterContent` and `setOnCancel` used to leak into every later modal,
  including those of other pages. They now belong to the modal they were set for. If your app set
  them once as app-wide values, set them again before each `openModal`.

### Added
- **Per-device `config.json`.** `useConfig()` now exposes `deviceConfig`, `saveDeviceConfig()` and
  `clearDeviceConfig()`: a config saved on the device (for example the file picked with
  `ConfigFileReader`) is stored in IndexedDB and laid over the bundled `/config.json`, key by key,
  on every start. Opt-in: apps that never save one get no new database and no change (ADR 0006).
- **Autologin retry without a reload.** The new `useAuth().retryAutoLogin()` runs autologin again
  in place; the default fallback's **Riprova** button uses it, and a custom `AutoLoginFallback`
  now receives it as the `retry` prop.
- **Credential login fallback.** With the new config key `autoLoginCredentialFallback: true`
  (and `autoLogin: true`), a failed autologin shows the normal login form plus a
  **Riprova accesso automatico** button; a session opened through the form behaves as on an
  installation without autologin. `useAuth()` exposes `isCredentialLogin`. Off by default.
- **The whole React Router API is re-exported** from `thecore-auth` (`Navigate`,
  `useSearchParams`, …), so host apps no longer need their own `react-router-dom` import.

### Fixed
- **Session and autologin.** Autologin sends one request on mount instead of two; a reload after
  autologin keeps the user on the current page instead of logging out or re-running autologin;
  session token sessions on an autologin installation now expire and send heartbeats; a heartbeat
  answer without a `token` header ends the infinite session with "Sessione scaduta" instead of
  breaking every later request; an expired stored token shows "Sessione scaduta" (not
  "Token non valido"), once, also on its `exp` second; the expiring-session timer no longer fires
  at 0 ms right after a login; an error response with a `null` body (other than 401/404) shows the
  generic alert and reaches the caller as the original axios error instead of a `TypeError`.
- **Login pages.** `LoginFormProvider` applies its documented props (`title`, `label`,
  `buttonText`, styles, `customVersion`, …); `clearLoginFormOnError` clears both fields only after
  a failed login, a successful login always clears the password, and `Login` and `SmartLogin`
  behave the same; `AuthPage` renders its `children` (falling back to the outlet).
- **Config and IndexedDB.** `useConfig().activity` stays current; a missing or broken host-app
  `package.json` no longer replaces the app with the error page (the version is just empty);
  `useConfig()` and `useIndexedDB` helpers create a missing store in an existing database, keep an
  `id` of `0`, close their connections, and `setDataWithAutoId` resolves the stored id;
  `useIndexedDB` reports "DB non pronto" while a new database opens.
- **Modal.** One Escape press closes once, and Escape does nothing while no modal is open; focus
  moves into the dialog on open and Tab stays inside it; `openModal({ onCancel })` uses its
  `onCancel` option; `setOnCancel(fn)` keeps `fn` instead of calling it at once.
- **Alerts, toasts and loaders.** An unknown alert type falls back to the info look instead of
  crashing the page; `DefaultLayout` renders one alert, not two; `closeAlert` always hides the
  banner; `useToast().promise` accepts plain string messages; `Loader` keeps one gradient per
  mount, counts each `moreGradients` entry once and leaves the page after the fade-out (it no
  longer blocks clicks); `LogoLoader` and `Loader` render without a `Logo`; an earlier
  `showLoadingFor` timer no longer hides a later loading early (the latest deadline wins, and
  `setIsLoading` cancels a pending timer).
- **Inputs and forms.** `SwitchRadio`, `SingleSelect` and `MultiSelect` are usable with the
  keyboard and screen readers (`MultiSelect` is now a combobox); `SingleSelect` options no longer
  submit the surrounding form; `MultiSelect` shows `0` and numeric display values and no longer
  crashes its search on numbers; `Input` and `InputLabel` no longer add an `undefined` class;
  `useForm().resetForm` restores the first render's values and `removeFile` on an empty field is a
  no-op instead of a crash.
- **Storage hooks.** `useStorage` no longer crashes the app when a `localStorage` write or remove
  fails (blocked storage, full quota), and its setter and `remove` (and those of `useAuthStorage`)
  are stable across renders like `useState`'s.
- **Routing.** An unknown URL shows the error page instead of a blank screen; `PackageRoutes` no
  longer crashes when the host page has no favicon link, and its default favicon now ships with the
  library.
- **Dates and devices.** `toDateValue` returns the local calendar day; `useDevice` reports a masked
  iPad as iPad on iOS and sets `isDesktop` for TVs, consoles and other non-mobile devices;
  `useEnvironmentInfo` reports the language's default numbering system and calendar.
- **SPOT RFID components.** `ConfigFileReaderAllBrowser` shows its iOS hint on current iPads and
  accepts the same `config.json` picked again; the `Header` logout and back buttons and the default
  logo have accessible names.

### Changed
- **`react-router-dom` is now a shared (peer) dependency** (ADR 0004), so host app and library use
  one Router. npm ≥ 7 installs it for you; if your app declares it, remove it from `package.json`
  and import the router from `thecore-auth` (an app on a router major other than 7 gets an
  `ERESOLVE` error until it moves to v7).
- **Docs corrected to match the code:** what the default autologin fallback shows,
  `parseUtcToLocal` (the local clock shows the UTC clock time) and `useViewportHeight` (`--vh` does
  not follow the on-screen keyboard).

### Internal
- The existing code is now covered by ~1200 tests (Vitest + React Testing Library) with a 100%
  coverage gate in CI; every bug above was found by this suite (ADR 0002).
- Refactors with no behavior change: unreachable branches removed from the `useConfig()` IndexedDB
  helpers, `ModalMain`, the `Dashboard` toasts, the `DefaultLayout` `Toaster` options and
  `FileDropzone`.
- Fixes to the holiday calendar (`useCalendar`, `CalendarExample`) were made before its removal
  in `0.0.220` and do not ship.

### Details
- [Modal close resets custom slots](../changelog/2026-12-05-0.0.218-fix-modal-close-resets-custom-slots.md)
- [Per-device config.json](../changelog/2026-12-10-0.0.221-feature-device-config.md)
- [Autologin retry](../changelog/2026-12-04-0.0.218-feature-autologin-retry.md)
- [Credential login fallback](../changelog/2026-12-04-0.0.218-feature-autologin-credential-fallback.md)
- [Router as a shared dependency](../changelog/2026-12-10-0.0.220-feature-router-shared-dependency.md)
- [Send one autologin request when the provider mounts](../changelog/2026-12-03-0.0.218-fix-autologin-duplicate-request.md)
- [Keep the generic Axios error handler working when the error body is null](../changelog/2026-12-03-0.0.218-fix-axios-null-error-body.md)
- [Keep the user's activity in the config current](../changelog/2026-12-03-0.0.218-fix-config-activity-stale.md)
- [Show "Sessione scaduta" for an expired stored session token](../changelog/2026-12-03-0.0.218-fix-expired-session-token-alert.md)
- [Create a missing IndexedDB store in an existing database](../changelog/2026-12-03-0.0.218-fix-indexeddb-second-store.md)
- [Arm the expiring-session timer with the computed session length](../changelog/2026-12-03-0.0.218-fix-session-timer-stale-length.md)
- [Document what the default autologin fallback shows](../changelog/2026-12-04-0.0.218-docs-autologin-fallback-reference.md)
- [Alert falls back to the info look for an unknown alert type](../changelog/2026-12-04-0.0.218-fix-alert-unknown-type-fallback.md)
- [Backend token not checked as a session token](../changelog/2026-12-04-0.0.218-fix-autologin-backend-token-reload.md)
- [Session token sessions keep their timers when autologin is configured](../changelog/2026-12-04-0.0.218-fix-autologin-timers-session-token.md)
- [Keep id 0 and resolve the stored id in ConfigContext setDataWithAutoId](../changelog/2026-12-04-0.0.218-fix-config-auto-id-zero.md)
- [Render the host app with no version when its package.json cannot be read](../changelog/2026-12-04-0.0.218-fix-config-package-json-fallback.md)
- [Show the iOS hint on iPads that send a macOS user agent](../changelog/2026-12-04-0.0.218-fix-config-reader-ipad-hint.md)
- [Render a single alert in DefaultLayout](../changelog/2026-12-04-0.0.218-fix-default-layout-single-alert.md)
- [Heartbeat without a session token ends the infinite session](../changelog/2026-12-04-0.0.218-fix-heartbeat-missing-session-token.md)
- [Keep an id of 0 in useIndexedDB setWithAutoId](../changelog/2026-12-04-0.0.218-fix-indexeddb-auto-id-zero.md)
- [Create every store when useIndexedDB hooks share a database](../changelog/2026-12-04-0.0.218-fix-indexeddb-hook-second-store.md)
- [Reset useIndexedDB readiness while a new database opens](../changelog/2026-12-04-0.0.218-fix-indexeddb-ready-on-db-change.md)
- [Input and InputLabel no longer add an undefined class when the style prop is omitted](../changelog/2026-12-04-0.0.218-fix-input-style-undefined-class.md)
- [Loader keeps one gradient per mount](../changelog/2026-12-04-0.0.218-fix-loader-gradient-per-mount.md)
- [Loader counts each extra gradient once](../changelog/2026-12-04-0.0.218-fix-loader-more-gradients-once.md)
- [Loader: remove the overlay from the page after the fade-out](../changelog/2026-12-04-0.0.218-fix-loader-unmount-after-fade.md)
- [LogoLoader renders only the spinner ring without a Logo](../changelog/2026-12-04-0.0.218-fix-logo-loader-without-logo.md)
- [Modal runs the close action once per Escape press](../changelog/2026-12-04-0.0.218-fix-modal-escape-single-close.md)
- [Modal ignores Escape while closed](../changelog/2026-12-04-0.0.218-fix-modal-escape-while-closed.md)
- [Modal: focus moves into the dialog on open and Tab stays inside it](../changelog/2026-12-04-0.0.218-fix-modal-focus-on-open.md)
- [openModal cancels through its onCancel option](../changelog/2026-12-04-0.0.218-fix-modal-open-on-cancel.md)
- [Keep the callback passed to ModalProvider setOnCancel](../changelog/2026-12-04-0.0.218-fix-modal-set-on-cancel.md)
- [Show the id 0 of a MultiSelect item with no display key](../changelog/2026-12-04-0.0.218-fix-multiselect-id-zero-display.md)
- [Show the error page on an unknown route](../changelog/2026-12-04-0.0.218-fix-package-routes-catch-all.md)
- [PackageRoutes renders without a favicon link on the host page](../changelog/2026-12-04-0.0.218-fix-package-routes-missing-favicon.md)
- [Render SingleSelect options with type="button"](../changelog/2026-12-04-0.0.218-fix-single-select-button-type.md)
- [SPOT RFID Header: name the logout and back buttons and the default logo](../changelog/2026-12-04-0.0.218-fix-spot-rfid-header-button-names.md)
- [Report a masked iPad as an iPad on iOS in useDevice](../changelog/2026-12-04-0.0.218-fix-use-device-masked-ipad.md)
- [Report the language's default numbering system and calendar in useEnvironmentInfo](../changelog/2026-12-04-0.0.218-fix-use-environment-info-locale-defaults.md)
- [Reset useForm to the first render's initialValues](../changelog/2026-12-04-0.0.218-fix-use-form-reset-initial-values.md)
- [useStorage no longer throws when a localStorage write or remove fails](../changelog/2026-12-04-0.0.218-fix-use-storage-write-guard.md)
- [AlertProvider: closeAlert always hides the alert banner](../changelog/2026-12-05-0.0.218-fix-alertprovider-closealert-hides.md)
- [AuthPage renders its children, falling back to the outlet](../changelog/2026-12-05-0.0.218-fix-authpage-children.md)
- [Clear the login form by the login outcome on Login and Smart login](../changelog/2026-12-05-0.0.218-fix-clear-login-form-on-error.md)
- [Accessible SwitchRadio, SingleSelect and MultiSelect](../changelog/2026-12-05-0.0.218-fix-inputs-accessibility.md)
- [LoadingProvider: an earlier showLoadingFor timer no longer hides a later loading early](../changelog/2026-12-05-0.0.218-fix-loading-timer-latest-deadline.md)
- [LoginFormProvider applies its documented props as initial values](../changelog/2026-12-05-0.0.218-fix-login-form-provider-props.md)
- [Bundle the default PackageRoutes favicon](../changelog/2026-12-05-0.0.218-fix-packageroutes-default-favicon.md)
- [Stable useStorage setter and remove](../changelog/2026-12-05-0.0.218-fix-stable-storage-setters.md)
- [useToast promise accepts plain string messages](../changelog/2026-12-05-0.0.218-fix-use-toast-promise-string-messages.md)
- [useDevice: isDesktop for devices that are neither mobile nor tablet](../changelog/2026-12-05-0.0.218-fix-usedevice-isdesktop-other-devices.md)
- [useForm: removeFile is a no-op on a field that has no files](../changelog/2026-12-05-0.0.218-fix-useform-remove-file-empty-field.md)
- [Document parseUtcToLocal as it behaves](../changelog/2026-12-10-0.0.221-docs-parse-utc-to-local-behavior.md)
- [Document that useViewportHeight does not follow the on-screen keyboard](../changelog/2026-12-10-0.0.221-docs-viewport-height-keyboard.md)
- [ConfigFileReaderAllBrowser: pick the same config.json again](../changelog/2026-12-10-0.0.221-fix-config-reader-same-file-repick.md)
- [Show 0 and numeric display values in MultiSelect](../changelog/2026-12-10-0.0.221-fix-multiselect-numeric-display-text.md)
- [toDateValue returns the local calendar day](../changelog/2026-12-10-0.0.221-fix-to-date-value-local-day.md)
- [Session token expired from its exp second on in every check](../changelog/2026-12-10-0.0.221-fix-token-expiry-boundary-second.md)
- Test-suite and refactor entries: see the `0.0.218`–`0.0.221` sections of [CHANGELOG.md](../../../CHANGELOG.md)

## [0.0.221] — 2026-12-10

### Added
- **Session expired alert text from code.** The new optional `AuthProvider` prop
  `getSessionExpiredMessage()` decides the text of the alert shown when an expiring session ends,
  so host apps can translate it and align it with their 401 text. Same rules as
  `getAxiosErrorMessage`: a string is shown as is, `undefined` keeps `Sessione scaduta`, `null` or
  `''` hides the alert (the logout still happens). Without the prop nothing changes.

### Details
- [Session expired alert text from code](../changelog/2026-12-10-0.0.220-feature-session-expired-message.md)

## [0.0.220] — 2026-12-09

### ⚠️ Breaking
- **The holiday calendar is gone.** `useCalendar`, `CalendarExample` (and its spot on the default
  `Dashboard`) and the `date-holidays` dependency are removed (ADR 0003): no company project used
  them, and every host app was installing and bundling ~675 kB for them. If you used `useCalendar`,
  run `npm install date-holidays` and call the library directly (migration in the changelog entry).

### Added
- **Session token renewal from responses.** With the new config key `renewTokenFromResponse: true`
  (off by default), every successful response that carries a new session token in the `Token`
  header replaces the current one, and the expiring-session logout moves to the new token's expiry:
  the session lasts as long as the user keeps working. Never applies to autologin. The backend must
  expose the header through CORS (`Access-Control-Expose-Headers: Token`). See ADR 0005.
- **Axios error texts from code.** The new optional `AuthProvider` prop
  `getAxiosErrorMessage(status, error)` decides the text of each axios error alert, so host apps
  can use their own i18n and backend error codes: a string is shown as is, `undefined` keeps the
  `config.json` text, `null` or `''` hides the alert. Without the prop nothing changes.
- `fetchAxiosConfig` takes an optional fifth argument `{ onTokenRenewed, getErrorMessage }`, so
  instances created without `AuthProvider` get both features; four-argument calls are unchanged.

### Fixed
- **The documented CSS import works.** `import 'thecore-auth/dist/thecore-auth.css'` failed to
  build because `package.json` `exports` listed only `"."`; the CSS subpath is now exported.

### Details
- [Remove the holiday calendar](../changelog/2026-12-09-0.0.219-refactor-remove-holiday-calendar.md)
- [Response token renewal](../changelog/2026-12-09-0.0.219-feature-response-token-renewal.md)
- [Axios error texts from code](../changelog/2026-12-09-0.0.219-feature-axios-error-texts.md)
- [CSS subpath export](../changelog/2026-12-09-0.0.219-fix-export-css-subpath.md)

## [0.0.219] — 2026-12-09

### Fixed
- **Sessions no longer expire right after login.** On a page load or a login, the expiring-session
  timer was armed with a stale (often ~0 ms) delay, so the user was sent back to the login page with
  "Sessione scaduta". The timer now uses the token's remaining lifetime computed in the same run.
- **A `401` after an `AuthProvider` remount logs out the right provider.** `fetchAxiosConfig` used
  to keep one axios instance bound to the callbacks of its first caller, so after a remount (e.g. an
  OTP login) a `401` ran the old provider's `logout` and the mounted one stayed authenticated.
  `/config.json` is now loaded once and shared, and each call gets its own instance bound to its own
  `onUnauthorized` / `onNotFound` / `onGenericError` callbacks. Public API unchanged.
- **Smaller bundle, no development JSX runtime in production.** The library build now externalizes
  every package in `dependencies` and `peerDependencies`, subpaths included (`react/jsx-runtime`,
  `react-icons/fa`, …), so `dist/` no longer ships its own copies of them. The GitLab CI template
  copied by `setup-deploy` builds host apps with `NODE_ENV=production`.

### Internal
- Development process tooling, no effect on the published package: Matt Pocock's skills as a Claude
  Code plugin, Odoo sprint and release tracking, `odoo-tracker` and `translator` subagents, a
  secret-scanning pre-commit hook, `npm run changelog`, the epic git flow, and a clean
  `npm run lint` on `main`.

### Details
- [Session timer armed on mount](../changelog/2026-12-09-0.0.218-fix-session-timer-armed-on-mount.md)
- [Axios callbacks per caller](../changelog/2026-12-09-0.0.218-fix-axios-callbacks-per-caller.md)
- [Externalized library dependencies](../changelog/2026-12-09-0.0.218-fix-externalize-bundle-deps.md)
- Process and tooling entries: see the `0.0.218` section of [CHANGELOG.md](../../../CHANGELOG.md)

## [0.0.218] — 2026-08-06

### Added
- `useEnvironmentInfo` is now part of the public API: a hook that reads browser/device environment
  signals (hardware, locale, connectivity, media-query preferences, storage estimate) that don't
  require a permission prompt. Every field it reads can optionally be mirrored to the console via
  the new `environmentInfoLog` config key, which defaults to `false` — and behaves the same as
  `false` if it's missing from `config.json` entirely. See the
  [useEnvironmentInfo docs](../hooks/useEnvironmentInfo.md).

### Fixed
- Fixed a stale-closure race in `AuthProvider`'s `window` `load` listener: on a hard reload, a
  login that completed just before the delayed `load` event fired could get silently reverted back
  to logged-out. `AuthProvider` now reads the token from a ref kept in sync on every render instead
  of the value captured when the listener was first registered.

### Details
- [useEnvironmentInfo — hook creation](../changelog/2026-07-29-0.0.217-use-environment-info-hook.md)
- [useEnvironmentInfo — config-gated logging, public export](../changelog/2026-08-06-0.0.217-use-environment-info-hook.md)
- [AuthProvider — stale-closure fix](../changelog/2026-08-06-0.0.217-fix-auth-provider-stale-load-listener.md)
