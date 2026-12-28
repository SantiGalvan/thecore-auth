# ConfigProvider / useConfig

> 🇮🇹 [Italiano](../../it/contexts/ConfigProvider.md) | 🇪🇸 [Español](../../es/contexts/ConfigProvider.md)

## Overview

`ConfigProvider` reads `public/config.json` (the bundled config) at runtime, lays the optional device config over it, and makes every key of the result available throughout the app via `useConfig()`. It also injects utility functions for IndexedDB access, date formatting, and session-key generation. If neither the bundled config nor a device config can be read, it renders an `ErrorPage` with a configuration template.

---

## Setup

Place `ConfigProvider` at the root of your tree, wrapping all other providers.

```jsx
import { ConfigProvider } from 'thecore-auth';

function App() {
  return (
    <ConfigProvider>
      {/* all other providers and your app go here */}
    </ConfigProvider>
  );
}
```

`public/config.json` must exist. Minimum example:

```json
{
  "baseUri": "https://api.example.com",
  "authenticatedEndpoint": "/auth/login",
  "usersEndpoint": "/users",
  "heartbeatEndpoint": "/auth/heartbeat",
  "firstPrivatePath": "/dashboard/",
  "firstPrivateTitle": "Dashboard",
  "infiniteSession": true,
  "timeDeducted": 30000,
  "renewTokenFromResponse": false,
  "alertTimeout": 5000,
  "axiosTimeout": 10000,
  "axiosErrors": {
    "unauthorized": "Session expired",
    "notFound": "Resource not found",
    "defaultMessage": "An error occurred",
    "networkError": "Cannot reach the server. Check your network connection and try again."
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "accessibleLogin": false,
  "passwordReveal": "never",
  "backendToken": "",
  "isDebug": false,
  "stopLoaderOnFinish": true
}
```

`axiosErrors.networkError` is optional: the text of the alert shown when a login gets no response from
the server. Without it the alert says `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.`

`accessibleLogin` is optional, `false` by default: with `true`, `Login` has stronger contrast, larger
controls and, if `passwordReveal` asks for it, a show-password control
([Accessible login](../pages/Login.md#accessible-login)). A device config can set it for a single device.
From 1.0.0 the accessible login is always on and the key is removed ([Upgrading to 1.0.0](../../../README.md#upgrading-to-100)).

`passwordReveal` is optional and read only with `accessibleLogin: true`: with `"never"` (default when the
key is absent) there is no show-password control, `"timed"` hides the shown password again after 10
seconds, `"toggle"` leaves it shown until the user hides it. Any other value counts as `"never"` and logs a
warning ([Password reveal](../pages/Login.md#password-reveal)).

---

## Hook API

```js
const config = useConfig();
```

All keys from `config.json` are available directly. In addition, `ConfigProvider` injects:

| Value | Type | Description |
|---|---|---|
| `version` | `string \| undefined` | Package version read from `package.json` (or `/package.json` in production); `undefined` when the host app's `/package.json` cannot be read |
| `sessionKey` | `string \| null` | Unique session key stored in `sessionStorage`; `null` if `hasSessionKey` is falsy |
| `activity` | `object` | User-activity signals from `useUserActivity` (internal hook) |
| `setCurrentDate` | `() => string` | Returns current date/time formatted as `"dd/mm/yyyy hh:mm:ss"` |
| `openIndexedDB` | `(dbName, storeName) => Promise<IDBDatabase>` | Opens (or creates) an IndexedDB database |
| `getDataIndexedDB` | `(dbName, storeName, key) => Promise<any>` | Reads a record by key from an IndexedDB store |
| `setDataIndexedDB` | `(dbName, storeName, data) => Promise<IDBValidKey>` | Writes a record to an IndexedDB store (`data.id` required) |
| `generateUniqueId` | `(dbName, storeName) => Promise<number>` | Returns a unique numeric ID not already present in the store |
| `deviceConfig` | `object \| null` | The device config stored on this device, as saved; `null` when none is stored. See [Device config](#device-config) |
| `saveDeviceConfig` | `(input) => Promise<void>` | Stores a device config and applies it at once. `input`: an object, a JSON string, or a `File`/`Blob` (e.g. the file picked in `ConfigFileReaderAllBrowser`). Rejects, storing nothing, when `input` is not a JSON object (`SyntaxError` for malformed JSON, `TypeError` for an array, `null` or a non-object) |
| `clearDeviceConfig` | `() => Promise<void>` | Removes the device config and goes back to the bundled config at once |
| `setDataWithAutoId` | `(dbName, storeName, data) => Promise<IDBValidKey>` | Writes a record, assigning an auto-generated unique numeric ID if `data.id` is missing, and resolves the ID the record was stored under. An `id` of `0` is kept. The generated `id` is also written into the `data` object it receives. |

### Device config

Every device running the same build reads the same bundled `/config.json`. A host app that needs
per-device values (for example a device's own `backendToken` or `appKey`) lets the user pick a
`config.json` on the device and passes it to `saveDeviceConfig`. Host apps that never call it
behave exactly as before. Background: [ADR 0006](../adr/0006-device-config-overlays-bundled-config.md).

- **Overlay.** The effective config is the bundled config with the device config laid over it,
  shallowly: a key of the device config replaces the same key of the bundled config, nested objects
  (e.g. `axiosErrors`) included, so supply a nested object whole. Keys the device config does not
  carry keep their bundled value.
- **Computed values win.** `version`, `sessionKey`, `activity`, `deviceConfig`, the device config
  functions and the IndexedDB/date helpers cannot be overridden by a device config or by the bundled
  config: a config that carries one of these keys has it dropped. `isDevelopment`,
  `hasSessionKey` and `appKey` are read from the effective config like any other key.
- **Persistence.** The device config is stored in IndexedDB (database `thecore-auth-device-config`,
  store `deviceConfig`) and applied on every start, across new builds, until it is replaced or
  cleared. The database is created by the first `saveDeviceConfig`: a host app that never saves one
  gets no database. Saves and clears apply in the order they are called.
- **Start-up.** The bundled config and the device config are read in parallel. With a device config
  stored, the app starts even when `/config.json` is missing (a console warning says so);
  `ErrorPage` appears only when both are missing, also after `clearDeviceConfig()` on a device
  without a bundled config. If the device config cannot be read, a console
  warning says so and the bundled config applies alone. A first start with neither cannot show a
  picker: ship a bundled config to set a device up.
- **Session.** Saving or clearing updates the config without a reload and does not touch the
  session. Ask for the file before login; if it changes `baseUri` or `backendToken` while a user is
  logged in, reload or log out after saving. A `sessionKey` already stored for the tab keeps its
  prefix until the next browser session, even if `appKey` changes.
- **Requests.** `AuthProvider` and every instance from `createAxiosInstances` use the effective
  config, so `baseUri`, `axiosErrors` and `trustedOrigins` of a device config apply to them; an
  instance keeps the config it was created with ([ADR 0014](../adr/0014-axios-reads-the-effective-config.md),
  [fetchAxiosConfig](../utils/fetchAxiosConfig.md)).

```jsx
import { useState } from 'react';
import { ConfigFileReaderAllBrowser, useConfig } from 'thecore-auth';

function DeviceSetup() {
  const { deviceConfig, saveDeviceConfig, clearDeviceConfig } = useConfig();
  const [error, setError] = useState(null);

  const handleFileChange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      await saveDeviceConfig(file);
      setError(null);
    } catch {
      setError('The selected file is not a valid config.json');
    }
  };

  if (deviceConfig) return <button onClick={clearDeviceConfig}>Use the default configuration</button>;

  return (
    <>
      <ConfigFileReaderAllBrowser handleFileChange={handleFileChange} />
      {error && <p>{error}</p>}
    </>
  );
}
```

### IndexedDB stores

Every helper that takes a `storeName` creates that store (key path `id`) on first use, even when the
database already exists with other stores. IndexedDB adds a store only through a version upgrade,
so the helpers open the database at its current version and, when the store is missing, raise the
version by one.

- `getDataIndexedDB` and `setDataIndexedDB` close their connection once the transaction completes.
- The connection returned by `openIndexedDB` stays open until you call `db.close()`. It closes by
  itself when a later call adds a store to the same database, so do not keep it across such calls.
- If another connection to the database does not close on `versionchange` (for example one opened
  by `useIndexedDB` on the same database, or by another tab), adding a store rejects with a
  `DOMException` named `BlockedError` instead of waiting.

---

## Usage

```jsx
import { useConfig } from 'thecore-auth';

function ApiExample() {
  const {
    baseUri,
    heartbeatEndpoint,
    isDebug,
    setCurrentDate,
    getDataIndexedDB,
    setDataWithAutoId,
  } = useConfig();

  const saveRecord = async () => {
    await setDataWithAutoId('myApp', 'logs', { message: 'Action taken' });
    if (isDebug) console.log('[App]: record saved at', setCurrentDate());
  };

  return (
    <div>
      <p>API base: {baseUri}</p>
      <p>Heartbeat: {heartbeatEndpoint}</p>
      <button onClick={saveRecord}>Save log</button>
    </div>
  );
}
```

---

## Notes

- `ConfigProvider` renders `ErrorPage` (not `null`) until the config is loaded; the error message appears only when neither the bundled config nor a device config can be read. Children are never mounted with an empty config object.
- `fetchConfig` is guarded by a `useRef` flag so it fires exactly once even in React Strict Mode.
- In development (`isDevelopment: true` in config), the version is read from `package.json` at build time. In production it is fetched from `/package.json` at runtime. If that fetch fails, answers a non-2xx status, or returns a body that is not a JSON object, the host app still renders: `version` is `undefined` (so the login version badge is hidden unless `customVersion` is set) and a console warning says the host app's `package.json` could not be read.
- `renewTokenFromResponse` (optional, `false` when missing): when `true`, `AuthProvider` renews the session token from the `Token` header of every successful response. See [AuthProvider](./AuthProvider.md).
- `hasSessionKey: true` + optional `appKey` string generates a prefixed UUID stored in `sessionStorage`. The key persists for the browser tab's lifetime.
- `showHeaderButton` is **deprecated and leaves thecore-auth at 1.0.0** ([ADR 0016](../adr/0016-product-components-leave-at-1-0-0.md)): only the deprecated [`Header`](../components/SpotRfidHeader.md) reads it. When the key is in the effective config (bundled or device config, whatever its value), one console warning per page load asks you to handle it in the host app; with [`AppHeader`](../components/AppHeader.md), pass `showBack`. The key stays readable through `useConfig()` until then.
