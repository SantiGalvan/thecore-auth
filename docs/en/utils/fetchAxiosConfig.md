# fetchAxiosConfig

> [Versione italiana](../../it/utils/fetchAxiosConfig.md) | [Versión española](../../es/utils/fetchAxiosConfig.md)

## Overview

`fetchAxiosConfig` is an async factory that creates a pre-configured [Axios](https://axios-http.com/) instance. It reads `baseURL` and error messages from the config you pass in `options.config` (with `AuthProvider`, the effective config, device config included) or, without it, from `/config.json`, automatically injects the JWT access token from `localStorage` into every request, and handles `401`, `404`, and generic HTTP errors through a unified response interceptor.

Without `options.config`, `/config.json` is loaded only once per page, even when several calls run at the same time. Each call returns a new Axios instance whose response interceptor runs the callbacks passed to **that** call, so different pages (or a remounted `AuthProvider`) get their own error handling.

## Import

```js
import { fetchAxiosConfig } from 'thecore-auth';
```

## Functions

### `fetchAxiosConfig(alert, onUnauthorized, onNotFound, onGenericError, options?)`

Creates an Axios instance configured for the current application, bound to the callbacks passed to this call.

| Name | Type | Description |
|------|------|-------------|
| `alert` | `(type: string, message: string) => void` \| `undefined` | Callback invoked to display an error notification. `type` is always `'danger'`. Typically the `alert` function from `useAlert`. |
| `onUnauthorized` | `() => void` \| `undefined` | Called when a `401` response is received. Use this to redirect the user to the login page. |
| `onNotFound` | `(error: AxiosError) => void` \| `undefined` | Called when a `404` response is received. |
| `onGenericError` | `(error: AxiosError) => void` \| `undefined` | Called for any other HTTP error status. |
| `options` | `{ config?: object, onTokenRenewed?: (token: string) => void, getErrorMessage?: (status: number, error: AxiosError) => string \| null \| undefined, isStale?: () => boolean }` \| `undefined` | Optional; **`config` is required from 1.0.0**. `config` is a whole config object, usually `useConfig()`: when given, `baseUri`, `axiosErrors` and `trustedOrigins` come from it and `/config.json` is not fetched (see **Effective config** below). `onTokenRenewed` is called with the value of the `Token` header of every 2xx response that carries one. `getErrorMessage` decides the alert text of each error response (see below). `isStale` marks the response of a session that has ended (see below). Without `config` the function reads `/config.json` as before and logs one console warning per page load. |

**Returns:** `Promise<AxiosInstance>` — a configured Axios instance for this caller (`undefined` if `/config.json` cannot be loaded, or if the config has no `axiosErrors`).

**Config shape** (`options.config` or `/config.json`):

```json
{
  "baseUri": "https://api.example.com",
  "trustedOrigins": ["https://reports.example.com"],
  "axiosErrors": {
    "unauthorized": "Session expired. Please log in again.",
    "notFound": "The requested resource was not found.",
    "defaultMessage": "An error occurred."
  }
}
```

`trustedOrigins` is optional (see **Trusted origins** below).

**Request interceptor behavior:**
- With `trustedOrigins` present, a request to an origin that is not trusted goes out without any `Authorization` header (also one you set yourself); the rules below apply only to trusted origins.
- Reads `accessToken` from `localStorage` (stored as a JSON-encoded string).
- If a token exists, sets `Authorization: Bearer <token>` on the request.
- If no token exists and no `Authorization` header was already set, removes the header entirely.

**Response interceptor behavior:**

| Status | Action |
|--------|--------|
| `2xx` with a `Token` header | Calls `options.onTokenRenewed(token)` when given; the response is returned unchanged |
| `401` | Removes `accessToken` from `localStorage`, calls `alert('danger', unauthorized)`, calls `onUnauthorized()` |
| `404` | Calls `alert('danger', notFound)`, calls `onNotFound(error)` |
| Other errors | Calls `alert('danger', defaultMessage + status + data.error)`, calls `onGenericError(error)` |

All error cases re-reject the promise so the caller's `.catch()` / `try-catch` still runs.

**Responses of an ended session** (`options.isStale`): when given, it is called as each response arrives. If it returns `true`, the session the request was sent for has ended (for example a logout, or another login, while the request was in flight): the interceptor skips every action of the table above (no `onTokenRenewed`, no alert, no `accessToken` removal, no callback) and only returns the response or re-rejects the error. `AuthProvider` passes it for the heartbeat, so a late heartbeat answer cannot end or replace the session that came after it.

**Error texts from code** (`options.getErrorMessage`): when given, it is called with the status and the full axios error (so error codes in the response body are reachable) at the moment of each error alert, and its return value decides the text:

| Return value | Alert |
|--------------|-------|
| Non-empty string | Shown verbatim, without the status suffix |
| `undefined` | The `config.json` text of the table above for that status |
| `null` or `''` | No alert |

The callbacks, the `401` token removal and the rejection happen in every case.

```js
const axios = await fetchAxiosConfig(alert, onUnauthorized, undefined, undefined, {
  getErrorMessage: (status, error) => {
    if (status === 401) return t('errors.sessionExpired');
    if (error.response?.data?.code) return t(`errors.${error.response.data.code}`);
    return undefined; // keep the config.json text
  },
  config, // from useConfig()
});
```

```js
const axios = await fetchAxiosConfig(
  (type, msg) => showToast(type, msg),
  () => navigate('/login'),
  (err) => console.warn('Not found', err),
  (err) => console.error('Server error', err),
  { config },   // from useConfig()
);

const { data } = await axios.get('/users/me');
```

---

## Usage

```jsx
import { fetchAxiosConfig, useAlert, useConfig, useNavigate } from 'thecore-auth';
import { useEffect, useState } from 'react';

function UserProfile() {
  const { alert } = useAlert();
  const config = useConfig();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const loadProfile = async () => {
      const axios = await fetchAxiosConfig(
        alert,
        () => navigate('/login'),   // redirect on 401
        (err) => console.warn('Not found:', err.response?.config?.url),
        (err) => console.error('Unexpected error:', err),
        { config },                 // effective config, required from 1.0.0
      );

      const { data } = await axios.get('/users/me');
      setProfile(data);
    };

    loadProfile();
  }, []);

  if (!profile) return <p>Loading...</p>;

  return (
    <div>
      <h1>{profile.name}</h1>
      <p>{profile.email}</p>
    </div>
  );
}
```

## Notes

- **Effective config** (ADR 0014): `AuthProvider` passes the effective config (the bundled config with the device config laid over it) as `options.config` to every instance it creates, its own requests included, so a device config that sets `baseUri`, `axiosErrors` or `trustedOrigins` moves them too, and a device config alone is enough to log in. When you call `fetchAxiosConfig` directly, pass `{ config: useConfig() }` to get the same; without it the instance reads the bundled `/config.json` only. An instance keeps the config it was created with: after `saveDeviceConfig` or `clearDeviceConfig`, create a new instance.
- **`config` is required from 1.0.0** (ADR 0014): the fetch of `/config.json` is removed, and a call without `config` logs an error and returns `undefined`. Until then such a call works as before and logs one console warning per page load. Pass `{ config: useConfig() }` today and nothing changes at the upgrade. Outside React, where `useConfig()` is not available, load the config yourself and pass the whole object.
- **One instance per call, config loaded once**: `/config.json` is fetched once per page load and shared by every call; if the load fails, the next call fetches it again. Each call returns its own instance, so interceptors or defaults you add to one instance do not affect the others: keep a reference to the instance you configured. The callbacks of an instance are the ones passed when it was created; an instance kept from before an `AuthProvider` remount still calls the old provider's `logout`, so ask `createAxiosInstances` for a new one after a remount.
- **Token source**: the token is read from `localStorage` on every request (inside the request interceptor), so token refreshes are reflected automatically without re-creating the instance.
- **Config errors**: if `/config.json` cannot be fetched or parsed, or the config (fetched or passed) has no `axiosErrors`, the factory logs the error to the console and returns `undefined`. Guard against this in callers by checking the return value before use.
- **Token renewal**: `onTokenRenewed` only reports the header; deciding whether to adopt the token is up to the callback. `AuthProvider` passes its own when `renewTokenFromResponse` is `true` (see [AuthProvider](../contexts/AuthProvider.md)). The backend must expose the header through CORS (`Access-Control-Expose-Headers: Token`), otherwise the browser hides it and nothing is renewed.
- **Trusted origins** (ADR 0012): when `config.json` has the key `trustedOrigins` (an array of origins, even `[]`), the trusted origins are the origin of `baseUri` plus the listed ones. The request interceptor sets `Authorization` only for a trusted origin and removes it otherwise (the request is not blocked), and `onTokenRenewed` receives the `Token` header only of a response from a trusted origin. The origin of a request is the URL axios sends it to: a relative URL counts as `baseURL`, an absolute or protocol-relative one as itself, and a URL that cannot be parsed as untrusted. Origins are compared by scheme, host and port (`https://api.example.com:443/v2` and `https://api.example.com` are the same origin). An entry that is not a valid origin is ignored with one `console.warn`; a value that is not an array counts as `[]`, with one warning. Without the key every origin is trusted, as before: use the instance only toward backends you trust, and a plain instance (`axios.create()` from the `axios` re-export) for third-party URLs. From 1.0.0 a missing key means `[]`.
- **Error texts**: `AuthProvider` passes its `getAxiosErrorMessage` prop as `getErrorMessage` to every instance it creates, its own requests included (see [AuthProvider](../contexts/AuthProvider.md)).
- **All callback parameters are optional**: pass `undefined` for any handler you do not need. The interceptor uses optional chaining (`?.`) for all callbacks.
- Without `options.config`, the factory depends on `/config.json` being served at the root of the dev/prod server. In tests, mock `fetch` or provide a local config file accordingly.
