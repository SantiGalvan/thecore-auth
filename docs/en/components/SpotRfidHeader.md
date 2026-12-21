# SpotRfidHeader

> [Versione italiana](../../docs/it/components/SpotRfidHeader.md) | [Versión española](../../docs/es/components/SpotRfidHeader.md)

> ⚠️ **Exported as `Header`** from `thecore-auth`. Import with: `import { Header } from 'thecore-auth'`

> ⚠️ **Deprecated, removed in 1.0.0** ([ADR 0016](../adr/0016-product-components-leave-at-1-0-0.md)): use [`AppHeader`](./AppHeader.md). `Header` logs one console warning per page load; it keeps its props, logo and rules until 1.0.0. The [`showHeaderButton`](../contexts/ConfigProvider.md) key it reads is deprecated too.

## Overview

`SpotRfidHeader` is the top navigation bar for SPOT RFID applications. It renders a logo area, the current page title, and a context-aware action button — either a logout button (on the home route when auto-login is disabled) or a back-navigation button (on non-home routes when `showHeaderButton` is enabled).

The header hides itself automatically while the global loading state is active. Logo, page title, and button visibility are all driven by the library's internal contexts — no manual wiring is required beyond passing an optional logo.

## Import

```jsx
import { Header } from 'thecore-auth';
```

## Props

| Name | Type | Default | Required | Description |
|---|---|---|---|---|
| `Logo` | `React component` | `undefined` | — | SVG component (function) rendered as the header logo. Takes priority over `logo`. |
| `logo` | `string` | `undefined` | — | URL of an image to render as the header logo. Used when `Logo` is not provided. If neither is supplied, the default MyTrack SVG is used. |

## CSS Variables

| Variable | Default | Description |
|---|---|---|
| `--header-height` | `60px` | Height of the header bar |
| `--width-logo-size` | `48px` | Width of the logo rendered inside the header |

## Usage

```jsx
import { Header } from 'thecore-auth';
import CompanyLogo from './assets/company-logo.svg?react';

// Option 1: SVG component (recommended — avoids extra HTTP request)
function App() {
  return (
    <div>
      <Header Logo={CompanyLogo} />
      <main>{/* page content */}</main>
    </div>
  );
}

// Option 2: image URL
function App() {
  return (
    <div>
      <Header logo="/assets/company-logo.png" />
      <main>{/* page content */}</main>
    </div>
  );
}

// Option 3: default logo (no props needed)
function App() {
  return (
    <div>
      <Header />
      <main>{/* page content */}</main>
    </div>
  );
}
```

## Notes

- The logout button appears only when `autoLogin` is `false` (from `useConfig`), or the session is a credential login (`isCredentialLogin` from `useAuth`, see the credential login fallback in `AuthProvider`), **and** the current route matches `home/:id`.
- The back button appears only when the current route does **not** match `home/:id` and `showHeaderButton` is `true` (from `useConfig`).
- The back button calls `navigate(-1)` from React Router — it relies on browser history being available.
- The icon-only buttons have accessible names for screen readers: `Logout` and `Indietro`. The default MyTrack logo is an image named `MyTrack`, a `logo` URL image is named `Logo` (its `alt`); a `Logo` component passed by the host app is rendered as is, so it names itself.
- The page title displayed in the center is derived from `configRoutes` (from `useConfig`); it falls back to `firstPrivateTitle` when no route matches.
- `Header` is an adapter over [`AppHeader`](./AppHeader.md): it passes the MyTrack logo as default, `showLogout` on `home/:id` and `showBack` elsewhere when `showHeaderButton` is on.
- Requires `AuthProvider`, `AlertProvider`, `ConfigProvider`, and `LoadingProvider` to be present in the tree.
