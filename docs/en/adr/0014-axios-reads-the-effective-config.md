# 14. Axios reads the effective config

Date: 2026-12-21

## Status

Accepted. Completes ADR 0006 for the authenticated requests.

## Context

ADR 0006 made the effective config (the device config laid over the bundled config) what the host
app reads through `useConfig()`. `fetchAxiosConfig` kept downloading `/config.json` on its own, so
the authenticated requests ignored the device config (#436): a device `baseUri` did not move login,
heartbeat or `createAxiosInstances` to another backend, a device `trustedOrigins` (ADR 0012) did not
restrict where the credential goes, and with a device config but no bundled config the instance was
`undefined` and login failed. `fetchAxiosConfig` is public API (ADR 0009) and can be called outside
React, where no effective config exists.

## Decision

1. **Config passed explicitly.** `fetchAxiosConfig` takes `options.config`, a whole config object;
   it reads `baseUri`, `axiosErrors` and `trustedOrigins` from it and does not fetch `/config.json`.
   Without `options.config` it fetches `/config.json` as before.
2. **`AuthProvider` passes the effective config**, read through a ref, so a `createAxiosInstances`
   kept from an earlier render still creates instances with the current config.
3. **Snapshot at creation.** An instance keeps the config it was created with; a later
   `saveDeviceConfig` or `clearDeviceConfig` affects only the instances created after it.
4. **Same failure contract.** A config without `axiosErrors` fails as a `/config.json` without it:
   `console.error` and an `undefined` instance.
5. **Config required from 1.0.0.** *(Added 2026-12-22, #474.)* The fetch of `/config.json` is removed
   at 1.0.0. The signature does not change: the config stays in `options.config`, so a caller that
   passes it today does nothing at the upgrade. A call without it follows the failure contract of
   point 4, with an error that names the missing config. Until then it works as before and logs one
   `console.warn` per page load (ADR 0009 §3).

## Considered options

- **Module-level store** written by `ConfigProvider` and read by `axiosInstance`: rejected; it fixes
  direct callers too, but it is hidden global state shared by two modules, the same coupling that
  broke remounted providers before 0.0.218, and it makes tests harder to isolate.
- **Config required, no fetch**: rejected for now; it breaks host apps that call `fetchAxiosConfig`
  with four arguments, so it needs a major (ADR 0009). Point 5 plans it for 1.0.0.
- **Throw when the config is missing**: rejected; it is as safe as returning `undefined` (no instance,
  no credential sent), but it would be a second breaking change, in how the function reports errors.
- **Config as the first argument at 1.0.0**: rejected; every direct caller would have to change its
  code on the day of the upgrade instead of before it.
- **Live read on every request**: rejected; an instance could send the credential to a new
  `baseUri` while its session was opened on the old one.

## Consequences

- Every request made through `AuthProvider` follows the device config, and a device config alone is
  enough to log in.
- A host app that calls `fetchAxiosConfig` directly follows the device config only if it passes
  `{ config: useConfig() }`; otherwise it keeps reading the bundled config.
- Two ways of loading the config coexist until 1.0.0 removes the fetch.
- The snapshot protects only the instances a host app keeps. `AuthProvider` creates a new instance
  for each of its own requests (login, heartbeat, user fetch), so after a `saveDeviceConfig` that
  changes `baseUri` during a session, the next heartbeat sends the session token to the new
  `baseUri`. ADR 0006 already asks the host app to request the file before login, or to log out or
  reload after saving; pinning the config to the session is left for a later change if needed.
