# AuthProvider / useAuth

> 🇮🇹 [Italiano](../../it/contexts/AuthProvider.md) | 🇪🇸 [Español](../../es/contexts/AuthProvider.md)

## Overview

`AuthProvider` is the central authentication context for `thecore-auth`. It manages the JWT session lifecycle: login, logout, token expiry, heartbeat renewal, and auto-login with a backend token. It depends on `ConfigProvider`, `LoadingProvider`, and `AlertProvider`.

---

## Setup

Place `AuthProvider` inside `ConfigProvider`, `LoadingProvider`, and `AlertProvider`, and inside a React Router context (it calls `useNavigate` internally). When you use `PackageRoutes`, the correct nesting is already handled for you.

```jsx
import { BrowserRouter } from 'thecore-auth';
import {
  ConfigProvider,
  AlertProvider,
  LoadingProvider,
  AuthProvider,
} from 'thecore-auth';

function App() {
  return (
    <BrowserRouter>
      <ConfigProvider>
        <AlertProvider>
          <LoadingProvider>
            <AuthProvider>
              {/* your app */}
            </AuthProvider>
          </LoadingProvider>
        </AlertProvider>
      </ConfigProvider>
    </BrowserRouter>
  );
}
```

### Props

| Prop | Type | Description |
|---|---|---|
| `children` | `ReactNode` | Your app |
| `getAxiosErrorMessage` | `(status: number, error: AxiosError) => string \| null \| undefined` | Optional. Decides the text of each axios error alert, the package's own requests included (login, heartbeat, autologin). A non-empty string is shown verbatim; `undefined` keeps the `config.json` text for that status; `null` or `''` shows no alert. Without the prop, alerts are unchanged |
| `getSessionExpiredMessage` | `() => string \| null \| undefined` | Optional. Decides the text of the session expired alert, shown when a session ends because it expired (expiring-session timer, stored session token already expired on reload, heartbeat without a session token). A non-empty string is shown verbatim; `undefined` keeps `Sessione scaduta`; `null` or `''` shows no alert (the logout still happens). Without the prop, the alert is unchanged |

```jsx
<AuthProvider
  getAxiosErrorMessage={(status, error) =>
    status === 401 ? t('errors.sessionExpired') : undefined
  }
  getSessionExpiredMessage={() => t('errors.sessionExpired')}
>
  {/* your app */}
</AuthProvider>
```

---

## Hook API

```js
const auth = useAuth();
```

| Value | Type | Description |
|---|---|---|
| `isAuthenticated` | `boolean \| null` | `null` during initial check, `true` when authenticated, `false` otherwise |
| `setIsAuthenticated` | `(value: boolean) => void` | Override authentication state directly |
| `autoLoginError` | `Error \| null` | Set when auto-login with `backendToken` fails |
| `retryAutoLogin` | `() => void` | After a failed auto-login, runs it again without reloading the page: clears `autoLoginError` (and `isCredentialLogin`) and sends a new auto-login request. Does nothing when `autoLogin` is off, an auto-login request is pending, or the user is authenticated |
| `isCredentialLogin` | `boolean` | With `autoLogin` and `autoLoginCredentialFallback` on: `true` once the user logs in through the form, or reloads with a stored session token, until the next `retryAutoLogin()`. Always `false` otherwise |
| `login` | `(e?: Event, formData: object) => Promise<boolean>` | Submit credentials; navigates to `firstPrivatePath` on success. Resolves `true` when the user was authenticated, `false` when the request failed or the response carried no session token; it never rejects. The user is told of a failure by a danger alert (see **Failed login alerts** in [Notes](#notes)) |
| `logout` | `() => void` | Clears storage and sets `isAuthenticated` to `false` |
| `createAxiosInstances` | `(onUnauthorized?, onNotFound?, onGenericError?) => Promise<AxiosInstance>` | Returns a configured Axios instance with error interceptors |
| `fetchHeartbeat` | `() => Promise<void>` | Calls the heartbeat endpoint and refreshes the token |
| `getTokenExpiry` | `(token?: string) => number \| undefined` | Decodes the JWT and returns milliseconds until expiry minus `timeDeducted`; `undefined` for the backend token when `autoLogin` is on (it never expires) |
| `checkTokenValidity` | `(token: string) => boolean` | Returns `true` if the token is present and not expired (a token is expired from its `exp` second on); always `true` for the backend token when `autoLogin` is on |
| `fetchUser` | `(token: string) => Promise<void>` | Fetches user data with the provided token (used for auto-login) |
| `handleLoad` | `() => void` | Validates the stored token on page reload |

---

## Usage

```jsx
import { useAuth } from 'thecore-auth';

function Dashboard() {
  const { isAuthenticated, logout, createAxiosInstances } = useAuth();

  const fetchData = async () => {
    // createAxiosInstances returns an Axios instance pre-configured
    // with authorization headers and error interceptors
    const axios = await createAxiosInstances();
    const res = await axios.get('/api/data');
    console.log(res.data);
  };

  if (isAuthenticated === null) return <p>Loading...</p>;
  if (!isAuthenticated) return <p>Not authenticated</p>;

  return (
    <div>
      <button onClick={fetchData}>Fetch data</button>
      <button onClick={logout}>Logout</button>
    </div>
  );
}
```

---

## Notes

- `isAuthenticated` starts as `null` (not `false`) to distinguish "not yet checked" from "checked and unauthenticated". Guard against `null` before rendering protected UI.
- Auto-login is triggered when `autoLogin: true` in `config.json` and `isAuthenticated` is `false`. The `backendToken` must be set in config.
- After a successful auto-login, the `backendToken` is stored in `localStorage` under `accessToken`, the same key a credential login uses for the session token: the Axios instance sends it as `Authorization: Bearer …` with every request. It is not a JWT and has no expiry, so `getTokenExpiry` and `checkTokenValidity` never log the user out because of it.
- With auto-login on, only the session opened with the `backendToken` skips the session timers (no expiry, no heartbeat). A session opened with a session token, e.g. by a `login()` with credentials, keeps them as without auto-login: an expiring session ends with the danger alert "Sessione scaduta" when the session token expires, and with `infiniteSession: true` the heartbeat renews it. When it ends, auto-login runs again, unless an earlier auto-login failed (`autoLoginError` is set) and was not retried.
- On a page reload with auto-login on, if `localStorage` still holds the configured `backendToken` and the user, the session is restored: no new auto-login request, and the user stays on the reloaded page. If the user is missing, or the stored token differs from the configured `backendToken` (e.g. it was changed in `config.json`), auto-login runs again and sends the user to the landing page.
- When `infiniteSession: true`, `fetchHeartbeat` is called on an interval before the token expires to obtain a fresh token without re-login. If the heartbeat fails, the user is logged out. If it succeeds but its response carries no `token` header, the user is logged out too, with the danger alert "Sessione scaduta".
- When `autoLoginError` is set (auto-login failed), the auto-login effect does not retry by itself: `Login` renders `DefaultAutoLoginFallback` or a custom fallback page. `retryAutoLogin()` clears the error and runs auto-login again: `Login` shows the loader while it runs, then the landing page on success, or the fallback with the new error on failure.
- **Credential login fallback** (`autoLogin: true` and `autoLoginCredentialFallback: true`): when auto-login fails, `Login` shows the login form plus an auto-login retry button instead of the fallback. A session opened through the form (`isCredentialLogin` is `true`) behaves as without auto-login: session timers and heartbeat per config, a page reload with a valid stored session token keeps the user on the page without auto-login, and when the session ends (logout, expiry, 401) the user gets the login form with the retry button and auto-login does not run by itself. A session opened with the `backendToken` behaves as without the option. With the key absent or `false`, nothing changes.
- **Several tabs of the same browser** share one stored session (`localStorage`), and each tab follows the changes made in the others:
  - when the session ends in another tab (logout, expiry, a `401`, or the stored session token becomes unreadable), this tab ends its session too: `isAuthenticated` becomes `false`, the protected routes send the user back to `/`, and no alert is shown. This tab does not write to the storage, which the other tab has already set. On an auto-login installation, auto-login then runs again as after a logout in the same tab (not after a credential login fallback session);
  - when another tab renews the session token of the same user (same `id`), this tab adopts it silently and its session timers follow the new token;
  - when another tab stores a session of a different user (different `id`), this tab ends its session as above, so it never shows one user's page with another user's credential;
  - a tab that is not logged in ignores a login made in another tab: it stays where it is, sends no heartbeat and arms no expiry timer for that session, and adopts it only on reload.
- **Failed login alerts**: a failed `login` shows one danger alert, on `Login`, on `SmartLogin` and when the host app calls it directly. No response from the server: the optional `axiosErrors.networkError` of the config, or `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.` without it; `getAxiosErrorMessage` is not called, because there is no status. A successful response without a session token: `axiosErrors.defaultMessage`, and the loader closes whatever `stopLoaderOnFinish` and `useCustomLoginTimeout` say. An error status: the axios error alert below, which `getAxiosErrorMessage` can suppress. The heartbeat, auto-login and the instances from `createAxiosInstances` still show no alert when the server is unreachable.
- `createAxiosInstances` accepts optional callbacks: `onUnauthorized` defaults to `logout`.
- **Response token renewal** (`renewTokenFromResponse: true` in `config.json`, off by default): every 2xx response of an instance from `createAxiosInstances` that carries a new session token in the `Token` header replaces the current token through the same setter `login()` uses, so the auth state, `localStorage` and the expiring-session timer all follow it: the session lasts as long as the user keeps using the app. It works with both session types, and with a credential login fallback session too, which holds a session token; with `infiniteSession: true` each renewal also re-arms the heartbeat interval. The header is ignored when the stored credential is not a valid session token (no session token yet for the `login()` response, responses arriving after a logout, a stored token that has expired or is invalid, the backend token of an autologin installation, which is never replaced), when it holds the current token, and when it is not a decodable JWT with a future `exp` (no logout, and nothing is written to the console). A `401` still logs out. The backend must expose the header through CORS (`Access-Control-Expose-Headers: Token`), otherwise the browser hides it and nothing is renewed.
- **Trusted origins**: with `trustedOrigins` in `config.json` (even `[]`), an instance from `createAxiosInstances` sends the session token only to the origin of `baseUri` and to the listed origins, and with `renewTokenFromResponse: true` adopts a new token only from their responses; requests elsewhere go out without the token. Without the key it sends the token to every origin and adopts a renewed token from any 2xx response, as before: use it only toward backends you trust. From 1.0.0 a missing key means `[]` (see [fetchAxiosConfig](../utils/fetchAxiosConfig.md)).
- **Axios error texts from code** (`getAxiosErrorMessage` prop): called with the status and the full axios error each time an instance from `createAxiosInstances` shows an error alert, so a language change at runtime shows up in the next alert, even on an instance created before it. Its return value is the alert text verbatim (no status suffix); `undefined` falls back to the `config.json` text (`unauthorized` for `401`, `notFound` for `404`, `defaultMessage` + status + `data.error` otherwise); `null` or `''` shows no alert. Either way `onUnauthorized` / `onNotFound` / `onGenericError` still run, a `401` still removes the token and the promise still rejects.
- **Session expired alert text from code** (`getSessionExpiredMessage` prop): called with no arguments each time the session expired alert is about to show, that is when the expiring-session timer logs the user out (`infiniteSession: false`), when a stored session token has already expired on reload (either session mode), and when the heartbeat of an infinite session returns no session token, so a language change at runtime shows up in the next alert. Its return value is the alert text verbatim; `undefined` falls back to `Sessione scaduta`; `null` or `''` shows no alert. The logout happens either way. The invalid token alert (`Token non valido`) and the axios error alerts are not affected.
