# Login

> [Italiano](../../it/pages/Login.md) | [Español](../../es/pages/Login.md)

## Overview

`Login` is the standard login page. It renders a card layout with a logo on one side and `LoginForm` on the other. It handles four scenarios automatically:

1. **Already authenticated** — if a valid token and user ID are present in storage, the user is immediately navigated to `firstPrivatePath + user.id`.
2. **Auto-login active, waiting** — shows the full-screen [loading screen](../routing/PackageRoutes.md#loading-screen) while the auto-login flow runs.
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
| `backgroundSrc` | `string` | the `--bg-image` CSS variable | No | URL of the background image |
| `backgroundOpacity` | `number` | `0.5` | No | Opacity of the whole background layer, image and color together, from 0 to 1 |
| `backgroundColor` | `string` | `#f1f1f1` | No | CSS color behind the image |
| `cardVariant` | `'solid' \| 'glass'` | `'solid'` | No | Look of the card; `'glass'` lets the blurred background show through |
| `cardPosition` | `'center' \| 'left' \| 'right'` | `'center'` | No | Horizontal position of the card |
| `logoPosition` | `'left' \| 'top'` | `'left'` | No | Position of the logo, only on screens at least 640px wide |
| `showDivider` | `boolean` | `false` | No | Line between logo and form when they are side by side |
| `animateEntrance` | `boolean` | `false` | No | The card fades in and slides up when the page opens |

The props from `backgroundSrc` down are described in [Visual options](#visual-options).

## Visual options

Without these props the page looks as it always has. A host app on the default routes passes them through [`loginProps` of `PackageRoutes`](../routing/PackageRoutes.md#login-page-options).

```jsx
<Login
  Logo={Logo}
  backgroundSrc="/images/warehouse.jpg"
  backgroundOpacity={0.8}
  cardVariant="glass"
  cardPosition="right"
  logoPosition="top"
  animateEntrance
/>
```

- **Background**: a value you do not pass keeps its default, so you can change the opacity alone. `backgroundSrc` accepts any URL, also with spaces, quotes or parentheses.
- **Glass card**: tinted with `--color-form`, so your card color still applies: to change the tint set that variable, because a background class in `styleCardForm` stays under it. Labels and placeholder keep a contrast of at least 4.5:1 also over a dark image, with the default colors. A browser without `backdrop-filter` shows the card opaque.
- **Version and autologin retry**: they are outside the card, directly on the background. Check that `--color-primary` is readable on your image.
- **Card position**: the card takes 85% of the page width, up to 1136px. Lower `--max-width-card-form` to make the shift more visible.
- **Logo position**: below 640px the logo is always above the form, whatever the value. With `'top'` the card height (`--height-card-form`) becomes a minimum.
- **Divider**: drawn only with a `Logo` beside the form, so never below 640px or with `logoPosition="top"`.
- **Entrance animation**: runs once, and never when the user asks for reduced motion (`prefers-reduced-motion`).
- An unknown value of `cardVariant`, `cardPosition` or `logoPosition` counts as the default.
- `styleCardForm` adds its classes to the ones of these options. `overrideStyle.cardForm` also replaces the classes of `cardVariant`, `logoPosition` and `animateEntrance`, and `overrideStyle.container` the ones of `cardPosition`.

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

> From 1.0.0 the accessible login is the only look of `Login`, always on, and `accessibleLogin` is removed: see [Upgrading to 1.0.0](../../../README.md#upgrading-to-100). Turn it on now to try it.

- **Contrast**: a darker input border and placeholder. The submit button, the version and the **Riprova accesso automatico** button keep the colors they have without the option.
- **Size**: fields and submit button 48px high, field text at 16px.
- **Loader**: a darker overlay behind the spinner, where the loader is the spinner (your own routes, or [a spinner of yours](../routing/PackageRoutes.md#keeping-the-spinner)), during auto-login too, so its white text reaches 4.5:1 also over a white page. When the login page closes, the overlay is the default one again.
- **Show password**: a **Mostra password** / **Nascondi password** button inside the password field, only if [`passwordReveal`](#password-reveal) asks for it.

Colors and sizes are new defaults of the CSS variables listed in [CSS variables](../css/css-variables.md#accessible-login), so the values your app sets still win:

- If you set `--padding-input` or `--padding-primary-button`, fields or button keep your padding and can stay below 48px. Remove the override to get the larger size.
- White text on the default primary color has a contrast of 3.04:1, below the 4.5:1 of WCAG AA. If your installation needs it, set `--color-primary` and `--color-primary-hover` to darker colors.

`overrideStyle` works as without the option. The reasons are in [ADR 0018](../adr/0018-accessible-login-is-opt-in.md).

### Password reveal

`passwordReveal` chooses how the user can show the typed password. It is read only with `accessibleLogin: true`, and a device config can set it for a single device.

| Value | Behavior |
|-------|----------|
| `"never"` (default, key absent) | There is no show-password button |
| `"timed"` | The password is hidden again 10 seconds after the press that showed it. The duration is fixed, and typing does not restart it |
| `"toggle"` | The password stays shown until the user hides it |
| Any other value, `""` and `null` included | As `"never"`, with one warning in the console per page load |

With `"timed"` and `"toggle"` the password starts hidden, and is also hidden by a second press, at every submit and when the page goes to the background (another tab, a device in standby).

On shared terminals and on screens in public view keep `"never"`: see [the threat model](../security/threat-model.md#6-password-shown-on-screen).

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
      loginProps={{ AutoLoginFallback: AutoLoginError }}
    />
  );
}
```

In a custom routing tree, pass it to `Login`:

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
