# Release Notes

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
