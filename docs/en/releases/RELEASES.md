# Release Notes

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
