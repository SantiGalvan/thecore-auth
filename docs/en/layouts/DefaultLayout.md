# DefaultLayout

> [Italiano](../../it/layouts/DefaultLayout.md) | [Español](../../es/layouts/DefaultLayout.md)

## Overview

`DefaultLayout` is the layout shell rendered around every route in `PackageRoutes`. It layers the following UI infrastructure above and below the route outlet:

- **PWA install prompt** — rendered when `pwa.customPrompt` is enabled in `ConfigContext`
- **Loading overlay** — driven by `LoadingContext`: inside `PackageRoutes` the [logo of the login page](../routing/PackageRoutes.md#loading-screen), which fades out over the page, and with your own routes a spinner
- **Alert banner** — driven by `AlertContext`
- **Sileo Toaster** — toast notifications configured via `sileoToastConfig` in `ConfigContext`, mounted once the toast library has loaded (see Notes)
- **Modal** — managed by `ModalContext`
- **Optional header / footer** — shown or hidden per route via the exclusion props

## Import

```js
import { DefaultLayout } from 'thecore-auth';
```

`DefaultLayout` is used automatically by `PackageRoutes`. Import it directly when you build a custom layout tree or when your app declares its own routes (see [Using your own routes](#using-your-own-routes)).

## Props

| Name | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `isMain` | `boolean` | `true` | No | When `true`, wraps the outlet in `<main>` and hides it while the loading overlay is active |
| `headerComponent` | `ReactElement` | `null` | No | Header element rendered above the outlet |
| `showHeaderOnLogin` | `boolean` | `false` | No | Show the header on the login route (`"/"`) |
| `headerExcludedRoutes` | `string[]` | `[]` | No | Route patterns (React Router `matchPath` format) where the header is suppressed |
| `footerComponent` | `ReactElement` | `null` | No | Footer element rendered below the outlet |
| `showFooterOnLogin` | `boolean` | `false` | No | Show the footer on the login route |
| `footerExcludedRoutes` | `string[]` | `[]` | No | Route patterns where the footer is suppressed |
| `promptComponent` | `ReactElement` | `null` | No | PWA install-prompt element, rendered only when `ConfigContext.pwa.customPrompt` is truthy |

## Usage

`DefaultLayout` is consumed by `PackageRoutes` automatically:

```jsx
<PackageRoutes
  headerComponent={<AppHeader />}
  showHeaderOnLogin={false}
  headerExcludedRoutes={['/settings/:id', '/print/*']}
  footerComponent={<AppFooter />}
  footerExcludedRoutes={['/settings/:id']}
  promptComponent={<PwaInstallBanner />}
/>
```

When building a custom layout shell, use it as the `globalLayout` override:

```jsx
const MyLayout = (
  <DefaultLayout
    isMain={false}
    headerComponent={<AdminHeader />}
    showHeaderOnLogin={false}
    footerComponent={<AdminFooter />}
  />
);

<PackageRoutes globalLayout={MyLayout} />
```

## Using your own routes

`DefaultLayout` is the only component that draws the alerts, the loading overlay, the modal and the Sileo toasts. A host app that declares its own routes instead of mounting `PackageRoutes` gets none of them: `activeAlert` still updates the alert state, but nothing appears on screen, including the alerts thecore-auth shows on its own (401, session expired, axios errors).

**Recommended:** use `DefaultLayout` as a layout route. It renders the matched route through `<Outlet />`:

```jsx
import { Routes, Route, DefaultLayout } from 'thecore-auth';

<Routes>
  <Route element={<DefaultLayout headerComponent={<MyHeader />} />}>
    <Route path="/" element={<MyLogin />} />
    <Route path="/packages" element={<Packages />} />
  </Route>
</Routes>
```

It must sit inside the router and inside `ConfigProvider`, `LoadingProvider`, `AlertProvider` and `ModalProvider`.

**Alternative:** mount the pieces yourself, once, near the root of your layout:

```jsx
import { useAlert, useLoading, Alert, Loading } from 'thecore-auth';

function AppShell({ children }) {
  const { showAlert } = useAlert();
  const { isLoading } = useLoading();
  return (
    <>
      {isLoading && <Loading />}
      {showAlert && <Alert />}
      {children}
    </>
  );
}
```

Only `Alert` and `Loading` are exported. The modal opened with `useModal()` and the Sileo toasts that replace the alert on mobile and tablet (`sileoToastEnabled: true`) are drawn only by `DefaultLayout`: if you need them, use the recommended setup.

## Notes

- Route exclusion uses React Router's `matchPath` — patterns like `'/report/:id'` and `'/admin/*'` are both valid.
- When `isMain` is `false`, the outlet renders as a plain fragment (no `<main>` wrapper and no hidden-while-loading behavior). Use this for dashboards that manage their own loading state.
- The `Alert` component is rendered once, outside `<main>`, so each `activeAlert` shows a single alert that stays visible while loading hides `<main>`.
- Sileo toast position defaults to `"bottom-right"` if `sileoToastConfig.position` is not set in config.
- The toast library is loaded on demand, in a chunk of its own. `DefaultLayout` starts the load at startup when `sileoToastEnabled` is `true`; otherwise the first toast raised through `useToast` loads it. The toast viewport mounts once the library has loaded, with the same `sileoToastConfig` position and options, and a toast raised while it loads appears as soon as it is ready. PWAs must precache the extra chunk like any other chunk of the build (`vite-plugin-pwa` does by default).
