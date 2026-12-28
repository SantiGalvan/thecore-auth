# PackageRoutes

> [Italiano](../../it/routing/PackageRoutes.md) | [Español](../../es/routing/PackageRoutes.md)

## Overview

`PackageRoutes` is the main entry point of the `thecore-auth` package. It mounts the complete routing tree — public routes, protected private routes, and the layout shell — in a single `<Routes>` tree. Internally it:

- reads injected public and private routes from `RouteContext`
- reads runtime config from `ConfigContext`
- sets the browser favicon via the `pathImg` prop
- sets the page `<title>` via `UsePageTitle`
- builds the layout layer (`DefaultLayout`, a custom element, or `null`)
- wraps private routes with `AuthPage` and optional extra providers
- shows `ErrorPage` on a URL that matches no route

## Import

```js
import { PackageRoutes } from 'thecore-auth';
```

## Props

| Name | Type | Default | Required | Description |
|------|------|---------|----------|-------------|
| `logoImg` | `React.ComponentType` | built-in SVG | No | Logo rendered on the login page and in the [loading screen](#loading-screen) |
| `loginProps` | `object` | `undefined` | No | Props passed to [`Login`](../pages/Login.md#props) on the `/` route: visual options and `AutoLoginFallback`. A `Logo` in it is ignored: the logo comes from `logoImg` |
| `loaderProps` | `object` | `undefined` | No | Look of the [loading screen](#loading-screen): the props of [`Loader`](../components/Loader.md#props) |
| `pathImg` | `string` | Package's MyWarehouse icon (bundled as a data URI) | No | URL written to `<link rel="icon">` on mount; skipped when the host page has no such link |
| `firstPrivateElement` | `ReactElement` | `<Dashboard />` | No | Component rendered at the first private route |
| `globalLayout` | `ReactElement \| 'none'` | `DefaultLayout` | No | Override the layout shell. Pass `'none'` to remove it entirely |
| `isMain` | `boolean` | `true` | No | Forwarded to `DefaultLayout`. Wraps the outlet in `<main>` when `true` |
| `headerComponent` | `ReactElement` | `null` | No | Header rendered above the outlet |
| `showHeaderOnLogin` | `boolean` | `false` | No | Show the header on the login page (`/`) |
| `headerExcludedRoutes` | `string[]` | `[]` | No | Route patterns where the header is hidden |
| `footerComponent` | `ReactElement` | `null` | No | Footer rendered below the outlet |
| `showFooterOnLogin` | `boolean` | `false` | No | Show the footer on the login page |
| `footerExcludedRoutes` | `string[]` | `[]` | No | Route patterns where the footer is hidden |
| `privateProvider` | `ReactElement` | `undefined` | No | Extra provider wrapping the private outlet (outermost layer) |
| `customProvider` | `ReactElement` | `undefined` | No | Extra provider wrapping `AuthPage` (inner layer) |
| `promptComponent` | `ReactElement` | `null` | No | PWA install-prompt component, rendered when `pwa.customPrompt` is enabled in config |

## Usage

```jsx
import { PackageRoutes } from 'thecore-auth';
import AppHeader from './components/AppHeader';
import AppFooter from './components/AppFooter';
import HomeDashboard from './pages/HomeDashboard';
import Logo from './assets/logo.svg?react';

function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      pathImg="/assets/logo.svg"
      firstPrivateElement={<HomeDashboard />}
      headerComponent={<AppHeader />}
      showHeaderOnLogin={false}
      headerExcludedRoutes={['/maintenance']}
      footerComponent={<AppFooter />}
      showFooterOnLogin={false}
    />
  );
}

export default App;
```

### Login page options

`loginProps` changes background, card and layout of the login page without declaring your own route. The values are in [Visual options](../pages/Login.md#visual-options).

```jsx
<PackageRoutes
  logoImg={Logo}
  loginProps={{
    backgroundSrc: '/images/warehouse.jpg',
    cardVariant: 'glass',
    AutoLoginFallback: MyAutoLoginError,
  }}
/>
```

### Loading screen

Every full-screen loading (login, autologin, `setIsLoading`, `showLoadingFor`) shows `logoImg` in a spinning ring, with nothing to pass. The logo fills the ring and is cropped to a circle: a square one with some margin around the drawing looks best, and the tips of a wide one are slightly cut. A PNG is never distorted; an SVG needs a `viewBox`. In the default layout the loader fades out when the loading ends, and meanwhile the page below is visible and receives the clicks.

`loaderProps` changes its look. It takes the props of [`Loader`](../components/Loader.md#props), with two defaults of its own, taken from the package's icon: eight soft gradients from red to yellow, on white, and an orange ring (`#f56907`). With a logo of other colors, pass gradients that match it: `gradients` replaces the list, `moreGradients` adds to it, and one is picked at random at every page load. `Logo` replaces `logoImg`.

```jsx
<PackageRoutes
  logoImg={Logo}
  loaderProps={{
    spinnerColor: '#60A5FA',
    gradients: [
      'bg-gradient-to-br from-blue-500 via-blue-400 to-blue-200',
      'bg-gradient-to-br from-cyan-200 via-blue-300 to-blue-500',
    ],
  }}
/>
```

A gradient with transparent colors needs a base, such as `bg-white`, or the page shows through.

- `text` or `children` of the loading props appear under the logo. The options that style the spinner (`spinner`, `spinnerStyle`, `textStyle`, `containerStyle`, `overrideStyle`) are ignored.
- A loading component of yours, given as `defaultComponent` of `LoadingProvider` or with `setLoadingComponent`, always wins.
- With `globalLayout="none"` the package shows the loader only during autologin; a page can still render [`Loading`](../components/Loading.md). There, and in a layout of yours that renders `Loading`, it leaves without the fade-out.

### Keeping the spinner

Pass the spinner as your loading component. This one looks like the one the package shows on your own routes, and follows every option of the loading props:

```jsx
import { LoadingProvider, LoadingComponent, useLoading } from 'thecore-auth';

const SpinnerLoading = () => {
  const { loadingProps } = useLoading();
  const { containerStyle = '', spinnerStyle = '', textStyle = '', overrideStyle } = loadingProps;

  return (
    <LoadingComponent
      {...loadingProps}
      overrideStyle={{
        container: `fixed top-0 bottom-0 left-0 right-0 flex items-center justify-center bg-loading-bg z-[999] ${containerStyle}`,
        spinner: `text-[20rem] relative animate-spin text-spinner ${spinnerStyle}`,
        text: `text-white text-2xl select-none absolute ${textStyle}`,
        ...overrideStyle,
      }}
    />
  );
};

<LoadingProvider defaultComponent={<SpinnerLoading />}>{/* your app */}</LoadingProvider>
```

Do not pass `<Loading />` itself: it would render itself without end.

### With custom providers

```jsx
import { ThemeProvider } from './contexts/ThemeContext';
import { PermissionProvider } from './contexts/PermissionContext';

function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      privateProvider={<ThemeProvider />}
      customProvider={<PermissionProvider />}
      firstPrivateElement={<HomeDashboard />}
    />
  );
}
```

The nesting order for private routes is:
`privateProvider > customProvider > AuthPage > Outlet`

## Notes

- `PackageRoutes` must be rendered inside a React Router `<BrowserRouter>` (or equivalent) and inside the `thecore-auth` context stack (see `ConfigProvider`, `AuthProvider`, etc.).
- The public route tree is rooted at `"/"`. The private route tree is rooted at `firstPrivatePath` (from `ConfigContext`) with a trailing `:id` segment.
- A URL that matches no route shows `ErrorPage` with the message "Pagina non trovata", inside the layout, to any user, authenticated or not. A host app's own `"*"` route, public or private, takes precedence over it.
- The favicon is updated only if the host page's `index.html` declares a `<link rel="icon">`; without one, the routes render normally and no link is added. An empty `pathImg` keeps the host page's favicon. Without `pathImg`, the favicon is the package's MyWarehouse icon, embedded in the bundle as a data URI: the host app needs no copy of the file.
- The index route always shows `Login`; change its look with `loginProps`.
- `globalLayout="none"` disables `Loading` (except during autologin), `Alert`, `Modal`, and `Toaster` unless you wire them up yourself.
