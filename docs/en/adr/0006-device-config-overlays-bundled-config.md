# 6. Device config overlays the bundled config

Date: 2026-12-10

## Status

Accepted

## Context

`ConfigProvider` read only the bundled config (`/config.json`), so every device running the same
build shared one configuration (#36). SPOT RFID host apps already let the user pick a `config.json`
on the device (`ConfigFileReader`, `ConfigFileReaderAllBrowser`) to get the device's own keys, but
each host app handled that file by itself and nothing fed it into `ConfigProvider`. On Android, PWAs
inside spot-wrapper can now read the device file system, so a file chosen on the device can reach
the front end.

## Decision

1. **Overlay, not replacement.** The effective config is the bundled config with the device config
   laid over it, shallowly: a key of the device config replaces the same key of the bundled config,
   nested objects included; every other key keeps its bundled value. Values `ConfigProvider` computes
   or injects (`version`, `sessionKey`, `activity`, the IndexedDB and date helpers, `deviceConfig`,
   `saveDeviceConfig`, `clearDeviceConfig`) always win.
2. **Opt-in, UI left to the host app.** `useConfig()` exposes `saveDeviceConfig(input)` (object,
   JSON string, or `File`/`Blob`), `clearDeviceConfig()` and `deviceConfig` (the stored object or
   `null`). The host app decides when to ask for the file, with the existing picker components.
   A host app that never calls them behaves exactly as before.
3. **Applied at once.** Saving or clearing updates the effective config without a reload; the
   session is not touched.
4. **Bundled config no longer required when a device config exists.** `ErrorPage` appears only when
   both are missing, including after a clear on a device without a bundled config. The device config
   lives in its own database (`thecore-auth-device-config`), created only by the first save. A
   failed IndexedDB read at start warns and falls back to the bundled config.

## Considered options

- **Device config replaces the bundled config entirely**: rejected; every device file would have
  to carry every key, and a new build adding a key would need a new file on every device.
- **`ConfigProvider` renders its own picker page when no device config is stored**: rejected; it
  would force a setup flow on every installation and break host apps that already handle the file.
- **Deep merge**: rejected; a shallow overlay is predictable, and a device that needs a different
  nested object (e.g. `axiosErrors`) supplies it whole.

## Consequences

- The device config persists across new builds; a key renamed in the bundled config can be shadowed
  by a stale device value until the device config is saved again or cleared.
- A first start with neither a bundled config nor a stored device config cannot show a picker:
  the host app must ship a bundled config to set up a device.
- Changing `baseUri` or `backendToken` while a user is logged in does not log them out; the host app
  asks for the file before login, or reloads/logs out after saving.

## Update — 2026-12-21

Point 1 now holds for both configs (#443). The values `ConfigProvider` computes or injects were
dropped from the device config only, so a bundled `config.json` carrying `sessionKey` without
`hasSessionKey` reached the host app as `sessionKey`. The overlay rule now lives in one pure module,
which drops these reserved keys from the bundled config and from the device config before laying
one over the other.
