# Changelog

Master index of every change tracked under `docs/en/changelog/` (see [AGENTS.md §2.9](AGENTS.md#29-changelog-entry-template-mandatory--step-45)
for the process). Each entry links to the detailed English changelog file; an Italian translation
of every entry lives under `docs/it/changelog/`.

## 0.1.0

- [feature-password-reveal-never-default](docs/en/changelog/2026-12-28-0.1.0-feature-password-reveal-never-default.md) — Password hidden by default, and one login page from 1.0.0
- [feature-default-logo-loader](docs/en/changelog/2026-12-28-0.1.0-feature-default-logo-loader.md) — The loading screen shows the login logo by default
- [fix-loader-autologin-visible](docs/en/changelog/2026-12-28-0.1.0-fix-loader-autologin-visible.md) — Loader visible during autologin, announced, still with reduced motion, fits phones
- [docs-loading-screen-decisions](docs/en/changelog/2026-12-28-0.1.0-docs-loading-screen-decisions.md) — Loading screen decisions (glossary, ADR 0018)
- [fix-login-flash-before-landing](docs/en/changelog/2026-12-28-0.1.0-fix-login-flash-before-landing.md) — Login page no longer flashes before the landing page
- [feature-loader-italian-accessible](docs/en/changelog/2026-12-28-0.1.0-feature-loader-italian-accessible.md) — Loader in Italian, announced and readable on the accessible login
- [refactor-smart-login-adapter](docs/en/changelog/2026-12-28-0.1.0-refactor-smart-login-adapter.md) — SmartLogin becomes a deprecated adapter over Login
- [docs-deprecate-login-css-variables](docs/en/changelog/2026-12-28-0.1.0-docs-deprecate-login-css-variables.md) — Login CSS variables without effect deprecated
- [feature-login-visual-options](docs/en/changelog/2026-12-28-0.1.0-feature-login-visual-options.md) — Visual options of Login, also from the default routes (loginProps)
- [docs-unify-smart-login-decision](docs/en/changelog/2026-12-28-0.1.0-docs-unify-smart-login-decision.md) — Decision to merge Smart login into Login (ADR 0018)
- [feature-password-reveal](docs/en/changelog/2026-12-28-0.1.0-feature-password-reveal.md) — Configurable password reveal on the accessible login (passwordReveal)
- [fix-accessible-login-brand-button](docs/en/changelog/2026-12-28-0.1.0-fix-accessible-login-brand-button.md) — Brand colors kept in the accessible login
- [fix-accessible-login-colors](docs/en/changelog/2026-12-28-0.1.0-fix-accessible-login-colors.md) — White button text in the accessible login
- [feature-accessible-login](docs/en/changelog/2026-12-28-0.1.0-feature-accessible-login.md) — Opt-in accessible login (accessibleLogin)
- [fix-login-single-submit-focus](docs/en/changelog/2026-12-28-0.1.0-fix-login-single-submit-focus.md) — One login at a time, focus after a failure and autofill hints
- [fix-login-unanswered-alert](docs/en/changelog/2026-12-28-0.1.0-fix-login-unanswered-alert.md) — Alert when a login gets no response or no session
- [fix-login-card-cut-off](docs/en/changelog/2026-12-28-0.1.0-fix-login-card-cut-off.md) — Login card never cuts off the form
- [fix-login-form-covered-by-retry](docs/en/changelog/2026-12-28-0.1.0-fix-login-form-covered-by-retry.md) — Login form usable again next to the autologin retry button
- [chore-impeccable-and-browser](docs/en/changelog/2026-12-28-0.1.0-chore-impeccable-and-browser.md) — Impeccable pinned for the team, a browser in the dev container, ADR 0018 on the opt-in accessible login
- [fix-remove-unauthorized-alert](docs/en/changelog/2026-12-29-0.1.0-fix-remove-unauthorized-alert.md) — No "Non sei autorizzato" alert when a private page sends to the login

## 0.0.242

- [docs-semver-from-0-1-0](docs/en/changelog/2026-12-28-0.0.242-docs-semver-from-0-1-0.md) — Next version 0.1.0, with semver on the 0.x line

## 0.0.241

- [chore-router-peer-floor](docs/en/changelog/2026-12-23-0.0.241-chore-router-peer-floor.md) — Raise the react-router-dom peer floor to ^7.18.5
- [feature-nightly-floor-audit](docs/en/changelog/2026-12-23-0.0.241-feature-nightly-floor-audit.md) — Nightly audit of the floors of the shared dependencies

## 0.0.240

- [docs-adr-0017-staged-email](docs/en/changelog/2026-12-22-0.0.240-docs-adr-0017-staged-email.md) — Record that npm emails the maintainer about a staged version
- [feature-readme-quality-metrics](docs/en/changelog/2026-12-22-0.0.240-feature-readme-quality-metrics.md) — Quality metrics in the README, refreshed at every version bump

## 0.0.239

- [docs-cra-contact-procedure](docs/en/changelog/2026-12-22-0.0.239-docs-cra-contact-procedure.md) — Name the CRA contact in the vulnerability handling procedure
- [chore-pin-actions-npm-ci](docs/en/changelog/2026-12-22-0.0.239-chore-pin-actions-npm-ci.md) — Actions pinned by commit SHA and publish from npm ci
- [feature-supply-chain-json-reports](docs/en/changelog/2026-12-22-0.0.239-feature-supply-chain-json-reports.md) — Audit and licence reports attached to every Release
- [feature-draft-first-publish](docs/en/changelog/2026-12-22-0.0.239-feature-draft-first-publish.md) — Draft the Release before npm publish, with safe re-runs
- [feature-nightly-evidence](docs/en/changelog/2026-12-22-0.0.239-feature-nightly-evidence.md) — Nightly evidence kept 90 days and supply-chain issue assigned
- [feature-nightly-fresh-resolution](docs/en/changelog/2026-12-22-0.0.239-feature-nightly-fresh-resolution.md) — Nightly check on the fresh resolution
- [feature-npm-trusted-publishing](docs/en/changelog/2026-12-22-0.0.239-feature-npm-trusted-publishing.md) — Publish to npm with trusted, staged publishing

## 0.0.238

- [feature-deprecate-spot-rfid-inputs](docs/en/changelog/2026-12-21-0.0.238-feature-deprecate-spot-rfid-inputs.md) — CardInputTag and InputGroup deprecated; SPOT RFID CSS variables deprecated in the docs
- [feature-range-card](docs/en/changelog/2026-12-21-0.0.238-feature-range-card.md) — RangeCard in the core, CardInputRange deprecated
- [feature-app-header](docs/en/changelog/2026-12-21-0.0.238-feature-app-header.md) — AppHeader in the core; Header and showHeaderButton deprecated
- [feature-config-file-reader-texts](docs/en/changelog/2026-12-21-0.0.238-feature-config-file-reader-texts.md) — ConfigFileReaderAllBrowser texts as props; ConfigFileReader deprecated
- [refactor-move-core-components-out-of-product-folders](docs/en/changelog/2026-12-21-0.0.238-refactor-move-core-components-out-of-product-folders.md) — Core components moved out of the product folders

## 0.0.237

- [dependabot-npm_and_yarn-dev-96f8ead705](docs/en/changelog/2026-12-22-0.0.237-dependabot-npm_and_yarn-dev-96f8ead705.md) — Bump the dev group: vite 8.4.4, react-router-dom 7.18.8
- [chore-bump-jest-dom-8-globals-17](docs/en/changelog/2026-12-22-0.0.237-chore-bump-jest-dom-8-globals-17.md) — Bump @testing-library/jest-dom to 8 and globals to 17
- [feature-announce-axios-config-required](docs/en/changelog/2026-12-22-0.0.237-feature-announce-axios-config-required.md) — fetchAxiosConfig warns that 1.0.0 requires the config

## 0.0.236

- [docs-announce-1-0-0-changes](docs/en/changelog/2026-12-21-0.0.236-docs-announce-1-0-0-changes.md) — Announce the host-app changes planned for 1.0.0

## 0.0.235

- [feature-optimize-svg-assets](docs/en/changelog/2026-12-17-0.0.235-feature-optimize-svg-assets.md) — Optimize the SVG assets and drop the duplicate logo
- [feature-toast-library-on-demand](docs/en/changelog/2026-12-17-0.0.235-feature-toast-library-on-demand.md) — Load the toast library on demand for direct toasts
- [feature-alert-device-on-demand](docs/en/changelog/2026-12-17-0.0.235-feature-alert-device-on-demand.md) — Choose toast or alert with on-demand device detection
- [chore-size-budget-check](docs/en/changelog/2026-12-17-0.0.235-chore-size-budget-check.md) — Fail CI when the initial chunk or the CSS exceeds its size budget
- [fix-axios-effective-config](docs/en/changelog/2026-12-21-0.0.235-fix-axios-effective-config.md) — Axios uses the effective config
- [refactor-session-token-classification](docs/en/changelog/2026-12-21-0.0.235-refactor-session-token-classification.md) — Session token classified in one pure module
- [refactor-stored-session-store](docs/en/changelog/2026-12-21-0.0.235-refactor-stored-session-store.md) — Stored session read and written through one session store
- [refactor-device-config-overlay](docs/en/changelog/2026-12-21-0.0.235-refactor-device-config-overlay.md) — Device config overlay rule in one pure module
- [feature-cross-tab-session-sync](docs/en/changelog/2026-12-21-0.0.235-feature-cross-tab-session-sync.md) — Sync the stored session across tabs
- [fix-alert-cancel-banner-timer](docs/en/changelog/2026-12-21-0.0.235-fix-alert-cancel-banner-timer.md) — Cancel the pending alert banner timer on unmount
- [chore-toolchain-node-26](docs/en/changelog/2026-12-21-0.0.235-chore-toolchain-node-26.md) — Toolchain on Node 26 Active LTS
- [fix-deploy-template-node-26](docs/en/changelog/2026-12-21-0.0.235-fix-deploy-template-node-26.md) — Deploy template on Node 26 with npm ci

## 0.0.234

- [docs-version-bump-order](docs/en/changelog/2026-12-17-0.0.234-docs-version-bump-order.md) — Version bump order: docs pushed to main before increment-version
- [refactor-lint-warnings-zero](docs/en/changelog/2026-12-17-0.0.234-refactor-lint-warnings-zero.md) — Lint with zero warnings, public API unchanged
- [chore-test-pool-vmforks](docs/en/changelog/2026-12-17-0.0.234-chore-test-pool-vmforks.md) — Run the jsdom tests on the vmForks pool
- [fix-test-order-independence](docs/en/changelog/2026-12-17-0.0.234-fix-test-order-independence.md) — Test files pass in any test order
- [fix-publish-skip-existing-release](docs/en/changelog/2026-12-21-0.0.234-fix-publish-skip-existing-release.md) — Publish workflow no longer fails on pushes without a version bump
- [fix-publish-partial-release-evidence](docs/en/changelog/2026-12-21-0.0.234-fix-publish-partial-release-evidence.md) — Publish fails on a Release with partial release evidence

## 0.0.233

- [chore-node-24-toolchain](docs/en/changelog/2026-12-16-0.0.233-chore-node-24-toolchain.md) — Run development, CI and publish on Node 24
- [fix-runtime-sbom-npm11](docs/en/changelog/2026-12-17-0.0.233-fix-runtime-sbom-npm11.md) — Runtime SBOM and audit work again on npm 11
- [chore-jsdom-31](docs/en/changelog/2026-12-17-0.0.233-chore-jsdom-31.md) — Run the tests on jsdom 31
- [chore-vitest-5](docs/en/changelog/2026-12-17-0.0.233-chore-vitest-5.md) — Upgrade vitest and @vitest/coverage-v8 to 5
- [chore-eslint-10](docs/en/changelog/2026-12-17-0.0.233-chore-eslint-10.md) — Upgrade eslint to 10 and remove eslint-plugin-react
- [docs-agents-tech-stack-refresh](docs/en/changelog/2026-12-17-0.0.233-docs-agents-tech-stack-refresh.md) — Refresh the AGENTS.md tech stack

## 0.0.232

- [dependabot-npm_and_yarn-dev-e62a6a9934](docs/en/changelog/2026-12-15-0.0.232-dependabot-npm_and_yarn-dev-e62a6a9934.md) — Update vitest to 4.1.12 and user-event to 14.6.15
- [fix-licence-check-invalid-expiry-date](docs/en/changelog/2026-12-16-0.0.232-fix-licence-check-invalid-expiry-date.md) — Reject an impossible exception expiry date in the licence check
- [docs-threat-model-dashboard-gap-closed](docs/en/changelog/2026-12-17-0.0.232-docs-threat-model-dashboard-gap-closed.md) — Threat model: the Dashboard console gap is closed

## 0.0.231

- [fix-dashboard-console-token](docs/en/changelog/2026-12-15-0.0.231-fix-dashboard-console-token.md) — Dashboard logs a failed users request without the session token
- [docs-threat-model](docs/en/changelog/2026-12-15-0.0.231-docs-threat-model.md) — Threat model and README Security section
- [docs-security-policy](docs/en/changelog/2026-12-15-0.0.231-docs-security-policy.md) — SECURITY.md and vulnerability handling with the Art. 14 path
- [chore-main-ruleset](docs/en/changelog/2026-12-15-0.0.231-chore-main-ruleset.md) — Versioned ruleset on main with admin bypass
- [feature-minor-major-bump-scripts](docs/en/changelog/2026-12-15-0.0.231-feature-minor-major-bump-scripts.md) — Minor and confirmed major bump scripts
- [feature-audit-every-severity-vex](docs/en/changelog/2026-12-15-0.0.231-feature-audit-every-severity-vex.md) — Runtime audit at every severity, with a VEX file attached to the Release
- [chore-jwt-decode-4](docs/en/changelog/2026-12-15-0.0.231-chore-jwt-decode-4.md) — Move to jwt-decode 4
- [fix-never-log-session-token](docs/en/changelog/2026-12-15-0.0.231-fix-never-log-session-token.md) — Never write the session token or backend token to the console
- [feature-trusted-origins](docs/en/changelog/2026-12-15-0.0.231-feature-trusted-origins.md) — Trusted origins for the authenticated axios instance (opt-in)

## 0.0.230

- [fix-script-test-timeouts](docs/en/changelog/2026-12-14-0.0.230-fix-script-test-timeouts.md) — Timeout budget for the script tests that run npm or load ESLint
- [fix-alert-close-test-fake-timers](docs/en/changelog/2026-12-14-0.0.230-fix-alert-close-test-fake-timers.md) — Alert close-button test no longer races the alert timeout
- [fix-provider-tree-test-timeouts](docs/en/changelog/2026-12-14-0.0.230-fix-provider-tree-test-timeouts.md) — Provider-tree integration tests warm up in beforeAll and get a cold-start timeout budget
- [feature-publish-release-evidence](docs/en/changelog/2026-12-14-0.0.230-feature-publish-release-evidence.md) — Release evidence on published versions
- [feature-pr-release-evidence](docs/en/changelog/2026-12-14-0.0.230-feature-pr-release-evidence.md) — Release evidence on pull requests: test reports, summary and verified SBOM

## 0.0.228

- [chore-ci-lint](docs/en/changelog/2026-12-14-0.0.228-chore-ci-lint.md) — Lint runs in CI and ignores the coverage report
- [chore-actions-v7](docs/en/changelog/2026-12-14-0.0.228-chore-actions-v7.md) — Actions checkout and setup-node v7 in every workflow
- [chore-remove-react-types](docs/en/changelog/2026-12-14-0.0.228-chore-remove-react-types.md) — Remove the unused React type packages
- [chore-vite-plugin-svgr-5](docs/en/changelog/2026-12-14-0.0.228-chore-vite-plugin-svgr-5.md) — Bump vite-plugin-svgr to 5
- [chore-react-hooks-7](docs/en/changelog/2026-12-14-0.0.228-chore-react-hooks-7.md) — eslint-plugin-react-hooks 7 with React Compiler rules as warnings
- [chore-vite-8](docs/en/changelog/2026-12-14-0.0.228-chore-vite-8.md) — Vite 8 with plugin-react 6 and a pinned browser target
- [docs-dependabot-major-epic](docs/en/changelog/2026-12-14-0.0.228-docs-dependabot-major-epic.md) — Document how a major Dependabot PR joins an epic
- [fix-library-build-test-without-public](docs/en/changelog/2026-12-14-0.0.228-fix-library-build-test-without-public.md) — Library build test passes without public/
- [refactor-react-compiler-lint-rules](docs/en/changelog/2026-12-14-0.0.228-refactor-react-compiler-lint-rules.md) — Align src/ with the React Compiler lint rules

## 0.0.227

- [dependabot-npm_and_yarn-dev-612cbbecc8](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-dev-612cbbecc8.md) — Dependabot dev group update (9 packages)
- [dependabot-npm_and_yarn-cross-spawn-7.1.2](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-cross-spawn-7.1.2.md) — Bump cross-spawn to 7.1.2
- [dependabot-npm_and_yarn-undici-7.30.5](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-undici-7.30.5.md) — Bump undici to 7.30.5
- [dependabot-npm_and_yarn-vite-6.4.6](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-vite-6.4.6.md) — Bump vite to 6.4.6
- [dependabot-npm_and_yarn-babel-core-7.29.19](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-babel-core-7.29.19.md) — Bump @babel/core to 7.29.19
- [dependabot-npm_and_yarn-vitest-4.1.11](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-vitest-4.1.11.md) — Bump vitest to 4.1.11
- [dependabot-npm_and_yarn-humanfs-node-0.16.8](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-humanfs-node-0.16.8.md) — Bump @humanfs/node to 0.16.8
- [dependabot-npm_and_yarn-minimatch-3.1.5](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-minimatch-3.1.5.md) — Bump minimatch to 3.1.5
- [dependabot-npm_and_yarn-flatted-3.6.1](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-flatted-3.6.1.md) — Bump flatted to 3.6.1
- [dependabot-npm_and_yarn-js-yaml-4.3.3](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-js-yaml-4.3.3.md) — Bump js-yaml to 4.3.3
- [dependabot-npm_and_yarn-brace-expansion-1.1.22](docs/en/changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-brace-expansion-1.1.22.md) — Bump brace-expansion to 1.1.22

## 0.0.226

- [fix-ua-parser-js-mit-licence](docs/en/changelog/2026-12-11-0.0.226-fix-ua-parser-js-mit-licence.md) — Downgrade ua-parser-js to the MIT-licensed 1.x line
- [chore-tailwind-vite-dev-dependency](docs/en/changelog/2026-12-11-0.0.226-chore-tailwind-vite-dev-dependency.md) — Move @tailwindcss/vite to devDependencies
- [feature-licence-check](docs/en/changelog/2026-12-11-0.0.226-feature-licence-check.md) — Licence check on runtime dependencies with a JSON policy
- [chore-dependabot-weekly-updates](docs/en/changelog/2026-12-11-0.0.226-chore-dependabot-weekly-updates.md) — Weekly grouped Dependabot updates and trivial rule for agents
- [chore-supply-chain-pr-report](docs/en/changelog/2026-12-11-0.0.226-chore-supply-chain-pr-report.md) — Non-blocking supply-chain report on pull requests
- [chore-publish-provenance-release](docs/en/changelog/2026-12-11-0.0.226-chore-publish-provenance-release.md) — Gate publish on audit and licences, add provenance and GitHub Release with SBOM
- [chore-nightly-supply-chain-run](docs/en/changelog/2026-12-11-0.0.226-chore-nightly-supply-chain-run.md) — Nightly supply-chain run with automatic issue
- [docs-adr-supply-chain-checks](docs/en/changelog/2026-12-11-0.0.226-docs-adr-supply-chain-checks.md) — ADR 0007 supply-chain checks
- [fix-unblock-runtime-advisories](docs/en/changelog/2026-12-11-0.0.226-fix-unblock-runtime-advisories.md) — Unblock the npm publish: axios and react-router runtime advisories
- [chore-sileo-0-1-6-no-theme](docs/en/changelog/2026-12-13-0.0.226-chore-sileo-0-1-6-no-theme.md) — Bump sileo to 0.1.6 without a toast theme

## 0.0.225

- [docs-italian-code-comments](docs/en/changelog/2026-12-11-0.0.225-docs-italian-code-comments.md) — Code comments in Italian

## 0.0.224

- [fix-heartbeat-after-logout](docs/en/changelog/2026-12-10-0.0.224-fix-heartbeat-after-logout.md) — Heartbeat response after logout no longer restores the ended session
- [fix-deploy-ssh-host-key-registry-password](docs/en/changelog/2026-12-11-0.0.224-fix-deploy-ssh-host-key-registry-password.md) — Deploy job verifies the deploy host SSH key and keeps the registry password off the ssh command line
- [docs-authenticated-axios-trusted-backends](docs/en/changelog/2026-12-11-0.0.224-docs-authenticated-axios-trusted-backends.md) — Use the authenticated axios instance only toward trusted backends
- [fix-stale-heartbeat-interceptors](docs/en/changelog/2026-12-11-0.0.224-fix-stale-heartbeat-interceptors.md) — Stale heartbeat no longer triggers axios interceptor side effects

## 0.0.223

- [fix-session-expired-alert-all-paths](docs/en/changelog/2026-12-10-0.0.223-fix-session-expired-alert-all-paths.md) — Session expired alert text from code for every session expired alert

## 0.0.222

- [docs-host-app-routes-alerts](docs/en/changelog/2026-12-10-0.0.222-docs-host-app-routes-alerts.md) — Document how host apps with their own routes show alerts

## 0.0.221

- [refactor-dashboard-unreachable-toast-defaults](docs/en/changelog/2026-12-10-0.0.221-refactor-dashboard-unreachable-toast-defaults.md) — Remove the unreachable Dashboard toast defaults
- [fix-config-reader-same-file-repick](docs/en/changelog/2026-12-10-0.0.221-fix-config-reader-same-file-repick.md) — ConfigFileReaderAllBrowser: pick the same config.json again
- [refactor-file-dropzone-branchless-drag](docs/en/changelog/2026-12-10-0.0.221-refactor-file-dropzone-branchless-drag.md) — FileDropzone: set the drag state without an unreachable branch
- [refactor-default-layout-toaster-options](docs/en/changelog/2026-12-10-0.0.221-refactor-default-layout-toaster-options.md) — Pass the DefaultLayout Toaster options without an unreachable fallback
- [fix-token-expiry-boundary-second](docs/en/changelog/2026-12-10-0.0.221-fix-token-expiry-boundary-second.md) — Session token expired from its exp second on in every check
- [fix-multiselect-numeric-display-text](docs/en/changelog/2026-12-10-0.0.221-fix-multiselect-numeric-display-text.md) — Show 0 and numeric display values in MultiSelect
- [docs-parse-utc-to-local-behavior](docs/en/changelog/2026-12-10-0.0.221-docs-parse-utc-to-local-behavior.md) — Document parseUtcToLocal as it behaves
- [fix-to-date-value-local-day](docs/en/changelog/2026-12-10-0.0.221-fix-to-date-value-local-day.md) — toDateValue returns the local calendar day
- [docs-viewport-height-keyboard](docs/en/changelog/2026-12-10-0.0.221-docs-viewport-height-keyboard.md) — Document that useViewportHeight does not follow the on-screen keyboard
- [feature-device-config](docs/en/changelog/2026-12-10-0.0.221-feature-device-config.md) — Load a per-device config.json over the bundled config

## 0.0.220

- [feature-router-shared-dependency](docs/en/changelog/2026-12-10-0.0.220-feature-router-shared-dependency.md) — Make react-router-dom a shared (peer) dependency and re-export its whole API
- [feature-session-expired-message](docs/en/changelog/2026-12-10-0.0.220-feature-session-expired-message.md) — Session expired alert text from code

## 0.0.219

- [fix-export-css-subpath](docs/en/changelog/2026-12-09-0.0.219-fix-export-css-subpath.md) — export the documented CSS subpath `thecore-auth/dist/thecore-auth.css` from `package.json` exports
- [refactor-remove-holiday-calendar](docs/en/changelog/2026-12-09-0.0.219-refactor-remove-holiday-calendar.md) — BREAKING: remove the holiday calendar (useCalendar, CalendarExample, date-holidays)
- [feature-response-token-renewal](docs/en/changelog/2026-12-09-0.0.219-feature-response-token-renewal.md) — Renew the session token from the Token header of every response
- [feature-axios-error-texts](docs/en/changelog/2026-12-09-0.0.219-feature-axios-error-texts.md) — Let host apps set the axios error texts from code

## 0.0.218

- [setup-matt-pocock-skills-scaffold](docs/en/changelog/2026-12-02-0.0.218-setup-matt-pocock-skills-scaffold.md) — scaffold the per-repo config the matt-pocock engineering skills assume: GitHub issue tracker, default triage label vocabulary, and single-context domain docs
- [chore-migrate-mattpocock-skills-to-plugin](docs/en/changelog/2026-12-02-0.0.218-chore-migrate-mattpocock-skills-to-plugin.md) — replace vendored Matt Pocock skill files with the official auto-updating `mattpocock-skills` Claude Code plugin
- [feature-odoo-project-tracking](docs/en/changelog/2026-12-02-0.0.218-feature-odoo-project-tracking.md) — integrate Odoo Project (via the Odooly CLI) as the sprint tracker, replacing Asana
- [chore-devcontainer-claude-plugin-persistence](docs/en/changelog/2026-12-02-0.0.218-chore-devcontainer-claude-plugin-persistence.md) — declare the `mattpocock-skills` plugin in project settings and persist `~/.claude` on a devcontainer volume so plugins survive rebuilds
- [docs-release-container-naming](docs/en/changelog/2026-12-02-0.0.218-docs-release-container-naming.md) — rename the Odoo release container convention from `Labs X.Y.Z` to `Release X.Y.Z`, since this npm library never ships to Labs
- [docs-skills-plugin-directory-rename](docs/en/changelog/2026-12-02-0.0.218-docs-skills-plugin-directory-rename.md) — switch to the Anthropic-directory build of Matt Pocock's skills plugin and fix renamed/removed skill names in AGENTS.md
- [docs-agents-md-token-diet](docs/en/changelog/2026-12-02-0.0.218-docs-agents-md-token-diet.md) — halve AGENTS.md (25 KB → 12.5 KB) by moving on-demand reference behind pointers, removing duplicated rules, and marking user-only skills
- [docs-trivial-request-class](docs/en/changelog/2026-12-02-0.0.218-docs-trivial-request-class.md) — add a `trivial` request class (replacing the README-only class) that skips grilling and spec but keeps issue, changelog, Odoo main task, and draft PR
- [chore-secret-precommit-hook](docs/en/changelog/2026-12-02-0.0.218-chore-secret-precommit-hook.md) — block secrets with a versioned `.githooks/pre-commit` hook (activated by the devcontainer), replacing the grep instruction in AGENTS.md §3
- [feature-odoo-translator-subagents](docs/en/changelog/2026-12-02-0.0.218-feature-odoo-translator-subagents.md) — add `odoo-tracker` and `translator` project subagents (Sonnet) so Odoo writes and translations run outside the main agent's context
- [docs-non-binding-agents-translations](docs/en/changelog/2026-12-02-0.0.218-docs-non-binding-agents-translations.md) — make the IT/ES AGENTS.md translations non-binding ("may lag; English wins" banner) and re-sync them with the `translator` subagent at version bump
- [docs-translator-keep-target-banner](docs/en/changelog/2026-12-02-0.0.218-docs-translator-keep-target-banner.md) — teach the `translator` subagent to keep a target-only banner (such as the non-binding notice of the IT/ES AGENTS.md) on every sync, not only at version bump
- [chore-changelog-scaffold-script](docs/en/changelog/2026-12-02-0.0.218-chore-changelog-scaffold-script.md) — add `npm run changelog`, which generates the EN + IT changelog skeletons and the `CHANGELOG.md` index line so the agent only writes the reasoning sections
- [docs-epic-git-flow](docs/en/changelog/2026-12-02-0.0.218-docs-epic-git-flow.md) — Epic git flow for multi-ticket specs
- [fix-lint-errors](docs/en/changelog/2026-12-02-0.0.218-fix-lint-errors.md) — Make npm run lint pass on main
- [epic-existing-code-tests](docs/en/changelog/2026-12-02-0.0.218-epic-existing-code-tests.md) — Open the existing-code test suite epic
- [test-test-foundation](docs/en/changelog/2026-12-02-0.0.218-test-test-foundation.md) — Test foundation: CI, tooling, coverage gate, testing guide
- [test-network-seam-axios-config-error](docs/en/changelog/2026-12-02-0.0.218-test-network-seam-axios-config-error.md) — Network seam, axios instance tests, failed config.json load
- [test-config-context-unit](docs/en/changelog/2026-12-02-0.0.218-test-config-context-unit.md) — ConfigContext unit tests
- [test-auth-context-unit](docs/en/changelog/2026-12-02-0.0.218-test-auth-context-unit.md) — AuthContext unit tests
- [test-login-logout-route-integration](docs/en/changelog/2026-12-02-0.0.218-test-login-logout-route-integration.md) — Login, logout and route access integration tests
- [test-double-alert-bug-record](docs/en/changelog/2026-12-02-0.0.218-test-double-alert-bug-record.md) — Record the double alert as a bug
- [test-session-autologin-integration](docs/en/changelog/2026-12-02-0.0.218-test-session-autologin-integration.md) — Session and autologin integration tests
- [test-session-bugs-record](docs/en/changelog/2026-12-02-0.0.218-test-session-bugs-record.md) — Record the session timer and expired token alert as bugs
- [test-login-pages](docs/en/changelog/2026-12-03-0.0.218-test-login-pages.md) — Test login pages
- [test-storage-hooks](docs/en/changelog/2026-12-03-0.0.218-test-storage-hooks.md) — Storage hook tests
- [test-routing-page-frame](docs/en/changelog/2026-12-03-0.0.218-test-routing-page-frame.md) — Routing and page frame tests
- [test-feedback-ui](docs/en/changelog/2026-12-03-0.0.218-test-feedback-ui.md) — Feedback UI tests: alerts, modals, loading, toasts
- [test-inputs-and-forms](docs/en/changelog/2026-12-03-0.0.218-test-inputs-and-forms.md) — Input and form tests: inputs, selects, dates, dropzone, form hooks
- [test-device-environment-hooks](docs/en/changelog/2026-12-03-0.0.218-test-device-environment-hooks.md) — Device and environment hook tests: device, orientation, viewport height, safe area, user activity
- [test-calendar-date-dashboard](docs/en/changelog/2026-12-03-0.0.218-test-calendar-date-dashboard.md) — Calendar, date utilities and dashboard tests
- [test-spot-rfid-components](docs/en/changelog/2026-12-03-0.0.218-test-spot-rfid-components.md) — SPOT RFID component tests
- [test-entry-points-coverage-gate](docs/en/changelog/2026-12-03-0.0.218-test-entry-points-coverage-gate.md) — Entry points and 100% coverage gate
- [fix-session-timer-stale-length](docs/en/changelog/2026-12-03-0.0.218-fix-session-timer-stale-length.md) — Arm the expiring-session timer with the computed session length
- [fix-expired-session-token-alert](docs/en/changelog/2026-12-03-0.0.218-fix-expired-session-token-alert.md) — Show "Sessione scaduta" for an expired stored session token
- [fix-axios-null-error-body](docs/en/changelog/2026-12-03-0.0.218-fix-axios-null-error-body.md) — Keep the generic Axios error handler working when the error body is null
- [fix-config-activity-stale](docs/en/changelog/2026-12-03-0.0.218-fix-config-activity-stale.md) — Keep the user's activity in the config current
- [fix-autologin-duplicate-request](docs/en/changelog/2026-12-03-0.0.218-fix-autologin-duplicate-request.md) — Send one autologin request when the provider mounts
- [fix-indexeddb-second-store](docs/en/changelog/2026-12-03-0.0.218-fix-indexeddb-second-store.md) — Create a missing IndexedDB store in an existing database
- [fix-indexeddb-hook-second-store](docs/en/changelog/2026-12-04-0.0.218-fix-indexeddb-hook-second-store.md) — Create every store when useIndexedDB hooks share a database
- [fix-indexeddb-auto-id-zero](docs/en/changelog/2026-12-04-0.0.218-fix-indexeddb-auto-id-zero.md) — Keep an id of 0 in useIndexedDB setWithAutoId
- [fix-indexeddb-ready-on-db-change](docs/en/changelog/2026-12-04-0.0.218-fix-indexeddb-ready-on-db-change.md) — Reset useIndexedDB readiness while a new database opens
- [fix-default-layout-single-alert](docs/en/changelog/2026-12-04-0.0.218-fix-default-layout-single-alert.md) — Render a single alert in DefaultLayout
- [fix-use-storage-write-guard](docs/en/changelog/2026-12-04-0.0.218-fix-use-storage-write-guard.md) — useStorage no longer throws when a localStorage write or remove fails
- [fix-package-routes-catch-all](docs/en/changelog/2026-12-04-0.0.218-fix-package-routes-catch-all.md) — Show the error page on an unknown route
- [fix-package-routes-missing-favicon](docs/en/changelog/2026-12-04-0.0.218-fix-package-routes-missing-favicon.md) — PackageRoutes renders without a favicon link on the host page
- [fix-logo-loader-without-logo](docs/en/changelog/2026-12-04-0.0.218-fix-logo-loader-without-logo.md) — LogoLoader renders only the spinner ring without a Logo
- [fix-loader-gradient-per-mount](docs/en/changelog/2026-12-04-0.0.218-fix-loader-gradient-per-mount.md) — Loader keeps one gradient per mount
- [fix-loader-more-gradients-once](docs/en/changelog/2026-12-04-0.0.218-fix-loader-more-gradients-once.md) — Loader counts each extra gradient once
- [fix-alert-unknown-type-fallback](docs/en/changelog/2026-12-04-0.0.218-fix-alert-unknown-type-fallback.md) — Alert falls back to the info look for an unknown alert type
- [fix-modal-escape-single-close](docs/en/changelog/2026-12-04-0.0.218-fix-modal-escape-single-close.md) — Modal runs the close action once per Escape press
- [fix-modal-escape-while-closed](docs/en/changelog/2026-12-04-0.0.218-fix-modal-escape-while-closed.md) — Modal ignores Escape while closed
- [fix-modal-focus-on-open](docs/en/changelog/2026-12-04-0.0.218-fix-modal-focus-on-open.md) — Modal: focus moves into the dialog on open and Tab stays inside it
- [fix-modal-set-on-cancel](docs/en/changelog/2026-12-04-0.0.218-fix-modal-set-on-cancel.md) — Keep the callback passed to ModalProvider setOnCancel
- [fix-modal-open-on-cancel](docs/en/changelog/2026-12-04-0.0.218-fix-modal-open-on-cancel.md) — openModal cancels through its onCancel option
- [fix-input-style-undefined-class](docs/en/changelog/2026-12-04-0.0.218-fix-input-style-undefined-class.md) — Input and InputLabel no longer add an undefined class when the style prop is omitted
- [fix-single-select-button-type](docs/en/changelog/2026-12-04-0.0.218-fix-single-select-button-type.md) — Render SingleSelect options with type="button"
- [fix-use-form-reset-initial-values](docs/en/changelog/2026-12-04-0.0.218-fix-use-form-reset-initial-values.md) — useForm resets to the first render's initialValues
- [fix-use-device-masked-ipad](docs/en/changelog/2026-12-04-0.0.218-fix-use-device-masked-ipad.md) — Report a masked iPad as an iPad on iOS in useDevice
- [fix-use-environment-info-locale-defaults](docs/en/changelog/2026-12-04-0.0.218-fix-use-environment-info-locale-defaults.md) — Report the language's default numbering system and calendar in useEnvironmentInfo
- [fix-use-calendar-last-week](docs/en/changelog/2026-12-04-0.0.218-fix-use-calendar-last-week.md) — Cover every day of the month in useCalendar's getWeeksInMonth
- [fix-use-calendar-today-holiday-local](docs/en/changelog/2026-12-04-0.0.218-fix-use-calendar-today-holiday-local.md) — Answer isTodayHoliday for the user's local day
- [fix-calendar-example-heading-year](docs/en/changelog/2026-12-04-0.0.218-fix-calendar-example-heading-year.md) — Name the listed year in the CalendarExample heading
- [fix-calendar-example-date-label](docs/en/changelog/2026-12-04-0.0.218-fix-calendar-example-date-label.md) — Name the CalendarExample date field Data
- [fix-use-calendar-week-days-local](docs/en/changelog/2026-12-04-0.0.218-fix-use-calendar-week-days-local.md) — Return the local week of a YYYY-MM-DD day in getWeekDays
- [fix-config-reader-ipad-hint](docs/en/changelog/2026-12-04-0.0.218-fix-config-reader-ipad-hint.md) — Show the iOS hint on iPads that send a macOS user agent
- [fix-spot-rfid-header-button-names](docs/en/changelog/2026-12-04-0.0.218-fix-spot-rfid-header-button-names.md) — SPOT RFID Header: name the logout and back buttons and the default logo
- [fix-multiselect-id-zero-display](docs/en/changelog/2026-12-04-0.0.218-fix-multiselect-id-zero-display.md) — Show the id 0 of a MultiSelect item with no display key
- [fix-loader-unmount-after-fade](docs/en/changelog/2026-12-04-0.0.218-fix-loader-unmount-after-fade.md) — Loader: remove the overlay from the page after the fade-out
- [refactor-config-indexeddb-dead-branches](docs/en/changelog/2026-12-04-0.0.218-refactor-config-indexeddb-dead-branches.md) — ConfigContext: remove the unreachable branches of the IndexedDB helpers
- [fix-config-package-json-fallback](docs/en/changelog/2026-12-04-0.0.218-fix-config-package-json-fallback.md) — Render the host app with no version when its package.json cannot be read
- [docs-autologin-fallback-reference](docs/en/changelog/2026-12-04-0.0.218-docs-autologin-fallback-reference.md) — Document what the default autologin fallback shows
- [fix-config-auto-id-zero](docs/en/changelog/2026-12-04-0.0.218-fix-config-auto-id-zero.md) — Keep id 0 and resolve the stored id in ConfigContext setDataWithAutoId
- [fix-autologin-backend-token-reload](docs/en/changelog/2026-12-04-0.0.218-fix-autologin-backend-token-reload.md) — Backend token not checked as a session token
- [fix-heartbeat-missing-session-token](docs/en/changelog/2026-12-04-0.0.218-fix-heartbeat-missing-session-token.md) — Heartbeat without a session token ends the infinite session
- [fix-autologin-timers-session-token](docs/en/changelog/2026-12-04-0.0.218-fix-autologin-timers-session-token.md) — Session token sessions keep their timers when autologin is configured
- [feature-autologin-retry](docs/en/changelog/2026-12-04-0.0.218-feature-autologin-retry.md) — Autologin retry without reloading the page
- [feature-autologin-credential-fallback](docs/en/changelog/2026-12-04-0.0.218-feature-autologin-credential-fallback.md) — Credential login fallback when autologin fails
- [fix-login-form-provider-props](docs/en/changelog/2026-12-05-0.0.218-fix-login-form-provider-props.md) — LoginFormProvider applies its documented props as initial values
- [fix-clear-login-form-on-error](docs/en/changelog/2026-12-05-0.0.218-fix-clear-login-form-on-error.md) — Clear the login form by the login outcome on Login and Smart login
- [fix-stable-storage-setters](docs/en/changelog/2026-12-05-0.0.218-fix-stable-storage-setters.md) — Stable useStorage setter and remove, and stable useAuthStorage functions
- [fix-authpage-children](docs/en/changelog/2026-12-05-0.0.218-fix-authpage-children.md) — AuthPage renders its children, falling back to the outlet
- [fix-packageroutes-default-favicon](docs/en/changelog/2026-12-05-0.0.218-fix-packageroutes-default-favicon.md) — Bundle the default PackageRoutes favicon
- [fix-alertprovider-closealert-hides](docs/en/changelog/2026-12-05-0.0.218-fix-alertprovider-closealert-hides.md) — AlertProvider: closeAlert always hides the alert banner
- [fix-modal-close-resets-custom-slots](docs/en/changelog/2026-12-05-0.0.218-fix-modal-close-resets-custom-slots.md) — ModalProvider: closeModal resets the custom header, footer and cancel callback
- [fix-use-toast-promise-string-messages](docs/en/changelog/2026-12-05-0.0.218-fix-use-toast-promise-string-messages.md) — useToast promise accepts plain string messages
- [refactor-modal-main-dead-delete-error](docs/en/changelog/2026-12-05-0.0.218-refactor-modal-main-dead-delete-error.md) — ModalMain: remove the unreachable missing-item error
- [fix-loading-timer-latest-deadline](docs/en/changelog/2026-12-05-0.0.218-fix-loading-timer-latest-deadline.md) — LoadingProvider: an earlier showLoadingFor timer no longer hides a later loading early
- [fix-inputs-accessibility](docs/en/changelog/2026-12-05-0.0.218-fix-inputs-accessibility.md) — Accessible SwitchRadio, SingleSelect and MultiSelect
- [fix-useform-remove-file-empty-field](docs/en/changelog/2026-12-05-0.0.218-fix-useform-remove-file-empty-field.md) — useForm: removeFile is a no-op on a field that has no files
- [fix-usedevice-isdesktop-other-devices](docs/en/changelog/2026-12-05-0.0.218-fix-usedevice-isdesktop-other-devices.md) — useDevice: isDesktop for devices that are neither mobile nor tablet
- [fix-session-timer-armed-on-mount](docs/en/changelog/2026-12-09-0.0.218-fix-session-timer-armed-on-mount.md) — Arm the expiring-session timer with the computed session length on main
- [fix-axios-callbacks-per-caller](docs/en/changelog/2026-12-09-0.0.218-fix-axios-callbacks-per-caller.md) — Axios error callbacks bound to each caller, config loaded once
- [fix-externalize-bundle-deps](docs/en/changelog/2026-12-09-0.0.218-fix-externalize-bundle-deps.md) — Build: externalize every dependency of the library and build host apps in production mode

## 0.0.217

- [docs-rewrite-agents-for-thecore-auth](docs/en/changelog/2026-07-29-0.0.217-docs-rewrite-agents-for-thecore-auth.md) — rewrite AGENTS.md (+ IT/ES translations) so it reflects thecore-auth instead of the Bancolini planner app it had been overwritten with
- [use-environment-info-hook](docs/en/changelog/2026-07-29-0.0.217-use-environment-info-hook.md) — add internal `useEnvironmentInfo` hook for non-permission browser signals, plus the Vitest + React Testing Library setup this repo was missing
- [fix-auth-provider-stale-load-listener](docs/en/changelog/2026-08-06-0.0.217-fix-auth-provider-stale-load-listener.md) — fix a stale-closure race where a login completed just before a delayed `window` `load` event on a hard reload would get silently reverted
- [use-environment-info-hook](docs/en/changelog/2026-08-06-0.0.217-use-environment-info-hook.md) — gate `useEnvironmentInfo`'s per-field console logging behind a new `environmentInfoLog` config key (defaults to `false`, missing-safe), export the hook publicly, and remove its temporary validation call from `App.jsx`
