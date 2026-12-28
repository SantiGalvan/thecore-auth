# Testing guide

Operational rules for every test in `src/`. ADR 0002 (`docs/en/adr/0002-test-suite-policy.md`)
records why; this file says how. Name tests in English with the `CONTEXT.md` vocabulary
(autologin, autologin fallback, backend token, session token, expiring session, infinite session,
renewal lead time, heartbeat, landing page, Smart login, host app, user).

## What a test asserts

External behavior only: what a user sees and does (text, roles, navigation, alerts) or what a host
app observes (hook return values, context values, calls that leave the package at a seam). Query
with Testing Library roles and text. Drive every interaction with `@testing-library/user-event`
(`const user = userEvent.setup()`, then `await user.click(...)`, `await user.type(...)`).

A test that can only pass by reaching into internals marks the module as untestable without
change: open a `needs-triage` + `found-by-tests` issue and move on (see **`src/` stays unchanged**).

## Layout

- **Unit tests** sit next to the file under test: `Foo.jsx` → `Foo.test.jsx`.
- **Integration tests and shared helpers** (e.g. a helper rendering the full provider tree of
  `src/main.jsx`) live in `src/test/`. The library build starts from `src/index.js`, so nothing
  there ships; coverage excludes `src/test/**`.

## Seams

Pick the seam by the kind of test; mock at that seam and nowhere else.

| Seam | Used by | What is replaced |
|------|---------|------------------|
| **S1, network** | Integration tests; `src/api/axiosInstance.js`'s own tests | Global `fetch` is stubbed (see **Isolation traps**). `axios` is mocked so the real library and its real interceptors run against a fake adapter. |
| **S2, axios-instance module** | Unit tests of contexts, pages, hooks that call the backend | `vi.mock(".../api/axiosInstance.js", () => ({ fetchAxiosConfig: vi.fn() }))`, as in `src/contexts/auth/AuthContext.test.jsx`. |
| **S3, context hooks** | Unit tests of components, and of contexts with collaborators | Collaborator contexts are mocked through their hook module, which holds the context and its `use<Name>` hook apart from the provider (`vi.mock(".../config/useConfig.js", () => ({ useConfig: () => ({...}) }))`). |
| **S4, browser APIs** | Any test touching time or the browser | `vi.useFakeTimers()` for session token expiry and heartbeat timing; `import "fake-indexeddb/auto"` for IndexedDB; jsdom `localStorage`/`sessionStorage` (clear them in `beforeEach`); `matchMedia`, `navigator`, `window.location` stubbed with `vi.stubGlobal` or `Object.defineProperty(..., { configurable: true })`. `vitest.setup.js` gives every test a default `matchMedia` that matches no query (light-mode OS), because sileo calls it whenever the Toaster mounts; `vi.unstubAllGlobals()` returns to it, so a "not supported" test stubs `matchMedia` to `undefined` explicitly. |

Prior art: `src/contexts/auth/AuthContext.test.jsx` (S2 + S3, `renderHook`) and
`src/hooks/environment/useEnvironmentInfo.test.jsx` (S4).

### S1 helpers: `src/test/network.js`

Every S1 test uses these helpers; do not write another axios mock or fetch stub.

```js
import { fakeAdapter, respond, httpError, stubFetch } from "../test/network.js";

// vi.mock is hoisted above imports: load the factory lazily.
vi.mock("axios", async (importOriginal) =>
    (await import("../test/network.js")).mockAxiosModule(importOriginal));

stubFetch({ config: { baseUri: "...", axiosErrors: {...} } });  // answers /config.json and /package.json
fakeAdapter.mockImplementation(async (config) => respond(config, { user: {} }));
fakeAdapter.mockImplementationOnce(async (config) => { throw httpError(config, 401); });
```

- `stubFetch({ config, packageJson, packageJsonStatus })` answers `/config.json` with `config` and
  `/package.json` with `packageJson` at status `packageJsonStatus` (default 200); an `Error` as
  `packageJson` rejects that fetch, `PACKAGE_JSON_INVALID` answers a body that is not JSON. Special `config` values: an
  `Error` rejects the fetch, `CONFIG_NOT_FOUND`
  answers 404 with a body that is not JSON, `CONFIG_PENDING` never settles. Any other URL throws.
- `httpError(config, status, data)` builds the rejection the response interceptor reads
  (`error.response.status`, `error.response.data`).
- `networkError(config)` builds the rejection of a request that got no response.
- `fakeAdapter` lives on `globalThis`, so it is the same mock after `vi.resetModules()`; a test
  file that configures it resets it (`fakeAdapter.mockReset()`) in `beforeEach`.

### Provider tree: `src/test/renderAppTree.jsx`

`renderAppTree({ route, ui, authProps, loadingComponent })` renders the provider tree of `src/main.jsx` (`StrictMode`,
`LoadingProvider`, `ConfigProvider`, `AlertProvider`, `AuthProvider`, `LoginFormProvider`,
`ModalProvider`) around `ui` (default: the demo `<App />`), with `MemoryRouter` starting at `route`
(default `/`) in place of `BrowserRouter`; `authProps` are the props of `AuthProvider`,
`loadingComponent` the `defaultComponent` of `LoadingProvider`. Stub the
network (S1) before calling it. It also adds what the host page provides and jsdom lacks: Tailwind's
`.hidden { display: none }`, so `toBeVisible()` matches what a user sees, and the `link[rel='icon']`
that `PackageRoutes` updates. Integration tests live in `src/test/` next to it (prior art:
`src/test/configError.test.jsx`).

`src/test/hostPage.js` holds the host page pieces on their own (`ensureHostPageChrome`,
`ensureTailwindHidden`, `ensureFavicon`, `stubResizeObserver`), for unit tests and for
`src/test/mainEntry.test.jsx`, which loads the real `src/main.jsx` into a `#root` element. That test
also wraps `react-dom/client`'s `createRoot` to record each root and unmount it after the test: a
cleanup exception to the seams, which changes no behavior.

**Cold start** (`src/test/coldStart.js`, #363). The first test of a file that mounts the full
provider tree pays the cold transform and first execution of the whole tree; under
`npm run test:coverage` load that alone can exceed vitest's default 5 s test and 10 s hook timeouts.
So every such file (through `renderAppTree` or `src/main.jsx`):

- calls `vi.setConfig(PROVIDER_TREE_TIMEOUTS)` right after its `vi.mock` of axios (20 s test and
  hook timeouts, for that file only);
- if it calls `vi.resetModules()` per test, also runs `beforeAll(warmUpProviderTree)`: one throwaway
  render of the login page with a first `user-event`, then unmount and a module reset, so every test
  still gets fresh module state.

**Script tests** (`scripts/scriptTestTimeouts.js`, #365). A script test that generates the runtime
SBOM (`runtimeSbom.js` runs `npm sbom` through `spawnSync`), spawns `npm` itself or through
`readmeMetrics.js`, or imports ESLint
(statically or with `import()`) can also exceed 5 s under coverage load. Such a file calls
`vi.setConfig(SCRIPT_TIMEOUTS)` (20 s test and hook timeouts) after its imports;
`scripts/scriptTestTimeouts.test.js` fails when such a file leaves it out, or when any other script
test opts in. The library build test keeps its own explicit 120 s on its build hook, and the size check test
(`scripts/sizeCheck.test.js`) 60 s on each run of the script, which builds the library each time.

Unit tests keep the 5 s default, so a hung unit test still fails fast. With `shouldAdvanceTime` fake
timers the fake clock also moves in real time: leave at least a minute between a jump and the
deadline it must stay before.

## Isolation traps

Six pieces of state outlive a single test; reset them or tests leak into each other.

- **Fetch-based config loading.** `ConfigProvider` calls `fetch('/config.json')`, and so does
  `fetchAxiosConfig` when called without `options.config` (`AuthProvider` always passes it, ADR 0014); `ConfigProvider` also fetches `/package.json` unless the config has
  `isDevelopment: true`. Stub per test with `stubFetch` (**S1 helpers**), which answers by URL
  (`config.json` vs `package.json`), and call `vi.unstubAllGlobals()` in `afterEach`. The
  `fetchedRef` guard is per mount: a fresh `render` fetches again. `ConfigProvider` writes
  `sessionKey` to `sessionStorage` when `hasSessionKey` is set; clear it in `beforeEach`.
- **Cached axios instance.** `fetchAxiosConfig` caches its instance in a module-level variable and
  ignores later arguments (callbacks, `config.json`). Before each test that needs a fresh instance,
  call `vi.resetModules()` and re-import dynamically:
  `const { fetchAxiosConfig } = await import("../api/axiosInstance.js")`. Never add a test-only
  export to reset it.
- **Once-per-page-load warnings.** `AuthProvider` warns about a deprecated `tokenLog` once per
  module load (#377), `fetchAxiosConfig` about a call without `options.config` (#474), and
  `usePasswordReveal` about an unknown `passwordReveal` (#517). A test of
  the `tokenLog` warning calls `vi.resetModules()` and re-imports
  `AuthContext` dynamically, as for the cached axios instance.
- **sileo's toast store.** sileo keeps its toasts in module-level state, so a toast raised in one
  test is still there when the next test mounts a `Toaster`, and a test that never stubbed
  `ResizeObserver` then fails. A test that raises a toast calls `act(() => sileo.clear())` in
  `afterEach` (#419); stubbing `ResizeObserver` file-wide would hide the leak, not remove it.
- **Device config database.** `ConfigProvider` saves the device config in the IndexedDB database
  `thecore-auth-device-config`, which survives an unmount on purpose (#36). A file that saves a
  device config (`saveDeviceConfig`) deletes it in its top-level `beforeEach`, not only in the
  `describe` that saves one, so its other tests start without it (#419).
- **Session store.** `src/contexts/auth/sessionStore.js` exports one module-level `sessionStore`
  shared by `useAuthStorage`, `AuthProvider` and the axios interceptors (#440). It reads
  `localStorage` on every access, so `localStorage.clear()` resets what it returns; but a write that
  `localStorage` refused stays in its memory until a later write succeeds. Test refused writes and
  blocked storage on `createSessionStore(() => fakeStorage)`, never on the shared instance. A test of a
  change made in another tab (#441) dispatches a `StorageEvent`, whose `storageArea` jsdom accepts only
  as a real `Storage`: it refuses writes with a `Storage.prototype.setItem` spy on a fresh
  `createSessionStore()`, and unsubscribes in `afterEach` so no `storage` listener outlives the test. A test that
  needs `useAuthStorage` to see a 401 or renewal from an axios instance loaded after
  `vi.resetModules()` re-imports `useAuthStorage` after the reset, so both share the same store.

**Console assertions** (`src/test/console.js`, #377). To check that a value never reaches the
console, call `spyConsoleOutput()`: it spies and silences every console method and returns a
function giving everything written so far, serialized in depth (an `Error`'s non-enumerable
fields, an axios error's `config.headers` included). Do not write another serializer.

**Test pools** (`vite.config.js` `test.projects`, #418). Each project runs on its own vitest pool:

- `src`: every other `src/` test on `vmForks`. jsdom is built once per worker, and each file still gets a
  fresh `vm` context and module registry, so no state crosses files. There is one process per
  worker, so `setTimeZone` (`process.env.TZ`) stays valid. Do not switch to `isolate: false`
  (shares modules and globals across files) or `vmThreads` (shares `TZ` across files).
- `src-forks`: the `src/` tests that redefine `window.location` (`vi.stubGlobal("location", ...)`,
  the #212 no-reload guard, or `Object.defineProperty(window, "location", ...)`) on `forks`. Inside a
  `vm` context `location` cannot be redefined. A new such test goes in `SRC_FORKS_TESTS` and in the
  known list of `scripts/testPools.test.js`, which fails until both agree. A shared helper in
  `src/test/` must not redefine `location`: the scan reads only test files.
- `node`: `scripts/` and `.githooks/` tests, node environment.

To check that tests do not depend on each other, run
`npx vitest run --sequence.shuffle.files` (file order), `npx vitest run <file> --sequence.shuffle`
(test order inside a file; add `--sequence.seed=<n>` to replay a failing order) and
`--maxWorkers=1` (every file through one worker).

## Recording bugs

The suite records bugs; it fixes none until the last suite ticket (#80) is merged.

- **Clear bug**: open an issue labeled `bug`, `ready-for-agent`, `found-by-tests`, then write an
  `it.fails` test asserting the *correct* behavior, with the issue number in its title:
  `it.fails("logs out when the heartbeat fails (#123)", ...)`. The suite stays green; the test
  turns red when the fix lands, and the fix removes `.fails`.
- **Doubtful behavior**: open an issue labeled `needs-triage`, `found-by-tests`, then write a
  normal test pinning the *current* behavior, with a comment linking the issue:
  `// Comportamento attuale, intento non chiaro: #124`.

Create the issues with `gh` (`docs/agents/issue-tracker.md`). No Odoo task for these issues: it is
created when a fix starts.

## `src/` stays unchanged

Tests and `src/test/` helpers are the only new files in `src/`; the only allowed edit to existing
`src/` code is a coverage exclusion, preceded by a comment explaining why the code cannot run under
jsdom, or why it cannot run at all (then link its `needs-triage` + `found-by-tests` issue; the
exclusion goes when the issue is resolved, ADR 0002 decision 2). Exclude as little as possible:

- `/* v8 ignore next -- @preserve */` above a single statement;
- `/* v8 ignore else -- @preserve */` above an `if` whose `else` (or missing `else`) cannot run; it
  does not reach the `else` of an `else if`, which needs `next` on the whole chain;
- `/* v8 ignore start -- @preserve */` … `/* v8 ignore stop -- @preserve */` around a block, and
  around anything in JSX: `next` reaches neither an attribute nor an expression container. Write the
  hints as `{/* … */}` children, or as bare comments between the attributes of an opening tag.

Keep `-- @preserve`: the JSX transform strips every other comment before coverage reads it.

```js
// Service worker registration: jsdom has no navigator.serviceWorker.
/* v8 ignore next -- @preserve */
navigator.serviceWorker.register("/sw.js");
```

Code that needs any other change to be testable gets a `needs-triage` + `found-by-tests` issue and
stays untested until the suite is done.

## Coverage

`npm run test:coverage` runs the suite with coverage, prints the summary, and writes the HTML
report and `coverage-summary.json` to `coverage/` (git-ignored), also when a test fails. CI adds
the JUnit reporter on the command line (`reports/junit.xml`, git-ignored) and uploads both as the
`test-reports` artifact (ADR 0008); `npm run readme-metrics` adds it the same way at the version bump.
Keep the JUnit reporter out of `vite.config.js`.

Thresholds in `vite.config.js` are pinned at 100% for lines, functions, branches and statements:
every change ships with the tests that cover it. A run below 100% fails, locally and in CI.

## Size budget

`npm run size-check` (`scripts/sizeCheck.js`, #426, ADR 0013) builds the library, bundles the
fixture host app `scripts/fixtures/sizeCheck/recommendedSetup.js` (providers plus `PackageRoutes`,
toasts disabled) with rolldown, minified, with React, React DOM and the router external, and
compares two sizes with `size-budget.json`, in bytes:

- `initialChunk`: the entry chunk plus every chunk it imports statically. Chunks reached only
  through `import()` (the on-demand toast chunk with `sileo` and `ua-parser-js`) are printed apart
  and do not count.
- `css`: `dist/thecore-auth.css`.

It runs as the `Check bundle size` step of the `test` job, after the tests. Exit code 1 prints, for
each size, the measured value, the budget and the difference. `--report <path>` also writes the measured
sizes as JSON, over budget too: `npm run readme-metrics` reads them from there.

**Updating the budget.** When a PR goes over budget, first check what grew: a dependency or a
static import that pulls an on-demand library back into the initial chunk is a regression to fix,
not a reason to raise the budget. When the growth is intended, set the new value in
`size-budget.json` in the same PR, as the measured size plus 5% rounded up, and say why in the PR
description and the changelog entry. Lowering it after a size win follows the same rule.
