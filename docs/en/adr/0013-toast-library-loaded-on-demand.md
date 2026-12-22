# 13. Toast library loaded on demand

Date: 2026-12-17

## Status

Accepted. The option of a separate package for the SPOT RFID and MyTask components is settled by
ADR 0016.

## Context

A measurement on 0.0.234 (rolldown, minified, React and the router external) found that a host app
with the recommended setup (providers plus `PackageRoutes`) puts about 327 kB of thecore-auth code
into its initial JavaScript chunk. `sileo` and its dependency `motion` account for 142 kB (43%),
`ua-parser-js` for 20 kB.

Host bundlers already drop unused exports: a host app importing only `useStorage` gets 29 kB. The
setup every host app uses still gets both libraries, because `AlertProvider` imports `useToast` and
`useDevice` statically and `DefaultLayout` always mounts sileo's `<Toaster>`. This happens even with
`sileoToastEnabled: false`, the documented default.

Toasts are shown in two cases. On mobile and tablet they replace the alert when the installation
enables them. A host app can also raise one directly through `useToast`, whatever the config says.

## Decision

1. **Now, in 0.0.x patches, with no change to the public API:**
   - `sileo` is loaded with a dynamic `import()` in a chunk of its own. The chunk loads at startup
     when `sileoToastEnabled` is on, otherwise on the first `useToast` call. `DefaultLayout` mounts
     the `<Toaster>` once the chunk has loaded.
   - `AlertProvider` reads the device type only when toasts are enabled and `customDeviceType` is
     empty, from the same chunk. `ua-parser-js` therefore leaves the initial chunk. `useDevice`
     keeps its static import and its return value.
   - An alert raised while the chunk is loading waits for it and is shown as a toast.
   - If the chunk fails to load, alerts fall back to the banner. Direct `useToast` calls log one
     `console.warn` and are dropped. The next call tries to load the chunk again. No alert, such as
     the session expired alert, is ever lost.
   - `useToast` keeps its documented contract: `success`, `error`, `info` and `warning` return
     nothing, and `promise` returns a promise that settles with the original outcome.
   - A `size-check` step in the `test` job fails the run when the initial chunk of the recommended
     setup, or the CSS, exceeds its budget. The budget is the size measured after this work plus 5%.
2. **Planned for 1.0.0**, a breaking change announced through deprecation in the release notes
   (ADR 0009): `sileo` and `ua-parser-js` become **optional peer dependencies**. A host app that
   enables toasts or uses `useToast` installs `sileo`. One that uses `useDevice`, or enables toasts
   without `customDeviceType`, installs `ua-parser-js`. Everyone else drops them from their runtime
   dependencies and SBOM.

## Considered options

- **Replace sileo with an in-house toast**: rejected. It removes 142 kB and three packages, but the
  look changes for every host app, `sileoToastConfig` must be mapped, and the code becomes ours to
  maintain.
- **Replace ua-parser-js with in-house detection**: rejected. `vendor`, `model` and `browser` from
  `useDevice` would become less precise for host apps that rely on them.
- **Make both optional peers now**: rejected. Before 1.0.0, nothing exported is removed (ADR 0009),
  and host apps that use toasts would break at their next install.
- **Show the banner until the chunk loads**: rejected. The same message would look different
  depending on timing, for a delay of a few milliseconds.
- **Move the SPOT RFID and MyTask components to a separate package**: rejected for now. Host
  bundlers already drop them when unused. A second package would need its own SBOM, release
  evidence and support period. To reconsider when 1.0.0 is grilled.

## Consequences

- The initial chunk of the recommended setup loses about 162 kB minified (about 54 kB gzip).
- Host apps need a bundler that splits dynamic imports (Vite, webpack). PWAs must precache the extra
  chunk, which `vite-plugin-pwa` does by default.
- `sileo` and `ua-parser-js` stay runtime dependencies, so in the SBOM and the audit, until 1.0.0.
- A dependency added later has to keep the initial chunk within the `size-check` budget, or the PR
  raises the budget explicitly.
