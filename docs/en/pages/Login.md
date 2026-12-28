# Login

> [Italiano](../../it/pages/Login.md) | [Español](../../es/pages/Login.md)

## Overview

`Login` is the standard login page. It renders a card layout with a logo on one side and `LoginForm` on the other. It handles four scenarios automatically:

1. **Already authenticated** — if a valid token and user ID are present in storage, the user is immediately navigated to `firstPrivatePath + user.id`.
2. **Auto-login active, waiting** — shows a full-screen `Loading` spinner while the auto-login flow runs.
3. **Auto-login failed** — renders `AutoLoginFallback` (or the built-in `DefaultAutoLoginFallback`) with the error and the auto-login retry.
4. **Credential login fallback** — with `autoLoginCredentialFallback: true` in `config.json`, a failed auto-login (or a credential login that ended) renders the normal login page plus a **Riprova accesso automatico** button instead of the fallback; see [Credential login fallback](#credential-login-fallback).

The form itself is managed by `LoginFormContext`. Style overrides are also pulled from `LoginFormContext`.

## Import

```js
import { Login } from 'thecore-auth';
```

`Login` is rendered automatically on the `"/"` route by `PackageRoutes`. Direct import is only needed when building a custom routing tree.

## Props

| Name | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `Logo` | `React.ComponentType` | `undefined` | No | SVG/image component rendered in the logo area of the card |
| `AutoLoginFallback` | `React.ComponentType<{ error: unknown, retry: () => void }>` | `DefaultAutoLoginFallback` | No | Component shown when auto-login fails; receives the error as the `error` prop and the auto-login retry (`retryAutoLogin` from `useAuth()`) as the `retry` prop |

## Default auto-login fallback

When auto-login fails and no `AutoLoginFallback` is passed, `Login` shows `DefaultAutoLoginFallback`: a centered message, a detail line, and a **Riprova** button. The message and the detail depend on the cause of the error:

| Cause | Message | Detail |
|-------|---------|--------|
| The request got no response (network unreachable) | `Impossibile raggiungere il server.` | `Controlla la connessione di rete e riprova.` |
| Response status `401` or `403` (backend token invalid or expired) | `Token non valido o scaduto.` | `Le credenziali di accesso automatico non sono più valide.` |
| Response status `500` or higher | `Errore del server.` | `Il servizio non è al momento disponibile. Riprova più tardi.` |
| Any other response status | `Errore <status>.` (e.g. `Errore 404.`) | `Si è verificato un errore imprevisto.` |
| Anything else, including a successful response with no user | `Accesso automatico non riuscito.` | `Si è verificato un errore imprevisto.` |

**Riprova** runs auto-login again without reloading the page: `Login` shows the loader while it runs, then sends the user to the landing page on success, or shows the fallback again with the new error on failure.

The fallback offers no way to reach the credentials form, by design: an installation with auto-login signs in with the backend token shared by the whole installation, so its users have no credentials of their own. An installation whose users also have credentials turns on the [credential login fallback](#credential-login-fallback) instead.

For a different behavior (other texts or layout, other actions) pass your own component through `AutoLoginFallback`; it receives the same `error`, and `retry` to run auto-login again.

## Credential login fallback

With `autoLogin: true` and `autoLoginCredentialFallback: true` in `config.json`, a failed auto-login does not render `AutoLoginFallback`: `Login` shows the normal login page (form, logo, version, styles) and, at the bottom, a **Riprova accesso automatico** button. The page shows no error message; the error stays in the console and in `autoLoginError`.

- **Riprova accesso automatico** runs `retryAutoLogin()`: the loader while it runs, then the landing page on success, or the login page with the button again on failure.
- A login through the form behaves as on an installation without auto-login. When that session ends (logout, expiry, 401) the user is back on this page, and auto-login does not run by itself: only the button starts it.

`autoLoginCredentialFallback` is ignored when `autoLogin` is off; absent or `false`, the page behaves as described above (scenarios 2 and 3).

## Failed login

A login that fails leaves the user on the form with one danger alert:

| Cause | Alert |
|-------|-------|
| No response (server unreachable) | `axiosErrors.networkError` from `config.json`; without the key, `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.` |
| Successful response without a session token | `axiosErrors.defaultMessage` |
| Response with an error status | The text for that status (`axiosErrors`, or `getAxiosErrorMessage` of `AuthProvider`, which can also suppress the alert) |

`getAxiosErrorMessage` is not called in the first two cases.

While a login is running the submit button is disabled and a second submit is ignored. After a failure a new login can be sent at once, and the focus goes back to the field to correct; see [LoginForm](../components/LoginForm.md#notes).

## Accessible login

With `accessibleLogin: true` in `config.json`, or in the device config of a single device, `Login` is easier to read and to operate. Absent or `false`, the page looks as it always has.

- **Contrast**: a darker primary color, so the white text of the submit button is readable, and a darker input border and placeholder. The **Riprova accesso automatico** button uses the darker primary color too. The version keeps the color it has without the option.
- **Size**: fields and submit button 48px high, field text at 16px.
- **Show password**: a **Mostra password** / **Nascondi password** button inside the password field. The password starts hidden and is hidden again at every submit.

Colors and sizes are new defaults of the CSS variables listed in [CSS variables](../css/css-variables.md#accessible-login), so the values your app sets still win:

- If you set `--padding-input` or `--padding-primary-button`, fields or button keep your padding and can stay below 48px. Remove the override to get the larger size.
- If you set `--color-primary`, your color stays: check that `--color-primary-text` is readable on it, and set `--color-primary-hover` too.

`overrideStyle` works as without the option. `SmartLogin` does not read the key. The reasons are in [ADR 0018](../adr/0018-accessible-login-is-opt-in.md).

## Usage

### Via `PackageRoutes` (standard)

```jsx
import { PackageRoutes } from 'thecore-auth';
import Logo from './assets/logo.svg?react';

function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      pathImg="/assets/logo.svg"
    />
  );
}
```

### Custom auto-login fallback

```jsx
import { PackageRoutes } from 'thecore-auth';
import Logo from './assets/logo.svg?react';
import AutoLoginError from './components/AutoLoginError';

// AutoLoginError receives { error, retry } as props
function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      firstPrivateElement={<HomeDashboard />}
    />
  );
}
```

To supply a custom fallback, use `Login` directly in a custom routing tree:

```jsx
import { Login } from 'thecore-auth';
import Logo from './assets/logo.svg?react';
import MyAutoLoginError from './components/MyAutoLoginError';

<Route index element={<Login Logo={Logo} AutoLoginFallback={MyAutoLoginError} />} />
```

A custom fallback with its own retry button:

```jsx
const MyAutoLoginError = ({ error, retry }) => (
  <section>
    <p>Sign-in failed: {error?.message}</p>
    <button onClick={retry}>Try again</button>
  </section>
);
```

## Notes

- The version badge (top-left) is shown when `version` or `customVersion` is set in `LoginFormContext`.
- Layout and style classes can be overridden via `overrideStyle` from `LoginFormContext` (keys: `container`, `cardForm`, `containerLogo`, `logo`).
- `Login` must be mounted inside `LoginFormProvider` (it does not wrap one itself); outside it the page throws `Non puoi modificare La login`.
- The logo comes only from the `Logo` prop: `LogoImg` from `LoginFormContext` is not rendered.
- `Login` calls `useViewportHeight()` to fix the `100vh` issue on mobile browsers.
- On small screens the card height is a minimum: the card grows with its content, a tall logo shrinks to its share of the card, and the page scrolls when needed.
- While the **Riprova accesso automatico** button is shown, the page container keeps `4rem` of padding below the form for it, also when `overrideStyle.container` replaces the default classes.
- `DefaultAutoLoginFallback` is an internal component and is not exported from the package.
