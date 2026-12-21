# AppHeader

> [Versione italiana](../../it/components/AppHeader.md) | [Versión española](../../es/components/AppHeader.md)

## Overview

`AppHeader` is the top bar of a host app: a logo, the page title, and optional logout and back buttons. Everything is driven by props; it draws no logo of its own.

It hides itself while the global loading state is active. In a backend token session it never shows the logout button, whatever its props say (see **Notes**).

## Import

```jsx
import { AppHeader } from 'thecore-auth';
```

## Props

| Name | Type | Default | Required | Description |
|---|---|---|---|---|
| `Logo` | `React component` | `undefined` | — | Component (for example an SVG import) rendered as the logo, with the `header-logo-size` class. Takes priority over `logo`. |
| `logo` | `string` | `undefined` | — | URL of an image rendered as the logo (`alt="Logo"`). Used when `Logo` is not a component. With neither, no logo is drawn. |
| `title` | `ReactNode` | `undefined` | — | Page title. Falls back to the `title` of the current route in `configRoutes`, then to `firstPrivateTitle` (from `useConfig`). |
| `showLogout` | `boolean` | `false` | — | Shows the logout button, except in a backend token session. |
| `showBack` | `boolean` | `false` | — | Shows the back button, which goes one step back in the browser history. |
| `logoutMessage` | `string` | `"Hai effettuato il logout"` | — | Text of the info alert raised after the logout. |
| `logoutLabel` | `string` | `"Logout"` | — | Accessible name of the logout button. |
| `backLabel` | `string` | `"Indietro"` | — | Accessible name of the back button. |

## CSS Variables

| Variable | Default | Description |
|---|---|---|
| `--header-height` | `60px` | Height of the header bar |
| `--width-logo-size` | `48px` | Width of the logo rendered inside the header |

## Usage

```jsx
import { AppHeader, DefaultLayout, useMatch } from 'thecore-auth';
import CompanyLogo from './assets/company-logo.svg?react';

function MyHeader() {
  const onHome = useMatch('home');

  return (
    <AppHeader
      Logo={CompanyLogo}
      showLogout={Boolean(onHome)}
      showBack={!onHome}
      logoutMessage="You signed out"
      logoutLabel="Sign out"
      backLabel="Back"
    />
  );
}

<DefaultLayout headerComponent={<MyHeader />} />
```

## Notes

- **Backend token session**: on an autologin installation (`autoLogin: true`) the logout button is never rendered, because signing out would only lead to an immediate autologin. After a login through the credential login fallback (`isCredentialLogin` from `useAuth`) the session is the user's own, and the button appears when `showLogout` asks for it. Props cannot override this rule.
- Logout calls `logout()` from `useAuth` and raises an `info` alert with `logoutMessage`.
- The back button calls `navigate(-1)` from React Router.
- A `Logo` component is rendered as is, so it names itself; a `logo` URL image is named `Logo`.
- Requires `AuthProvider`, `AlertProvider`, `ConfigProvider`, `LoadingProvider` and a router in the tree.
- Replaces the deprecated [`Header`](./SpotRfidHeader.md), which is removed in 1.0.0.
