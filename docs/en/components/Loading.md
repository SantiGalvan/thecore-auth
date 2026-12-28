# Loading

> [Versione italiana](../../docs/it/components/Loading.md) | [Versión española](../../docs/es/components/Loading.md)

## Overview

`Loading` is the full-screen loading overlay. It is visible for as long as it is mounted, so mount it while `isLoading` is `true`. It accepts no props; all configuration comes from `loadingProps` and `loadingComponent` exposed by `useLoading()`. What it shows, in this order:

1. `loadingComponent`, when set.
2. Inside [`PackageRoutes`](../routing/PackageRoutes.md#loading-screen), also in your own `globalLayout`: the logo of the login page in a spinning ring.
3. Anywhere else: a spinner with a text.

## Import

```js
import { Loading } from 'thecore-auth';
```

## Props

This component accepts **no props**. All configuration is provided through `LoadingContext`.

With the logo, only `text` and `children` apply: they appear under it, on a dark background, and without them only the logo is shown. The other `loadingProps` style the spinner and are ignored.

| Context value | Type | Default | Description |
|---|---|---|---|
| `loadingProps.spinner` | `boolean` | `true` | Whether to render the spinner icon |
| `loadingProps.spinnerStyle` | `string` | `undefined` | Extra Tailwind classes appended to the spinner |
| `loadingProps.text` | `string` | `'Caricamento...'` | Text shown in the center of the overlay, or under the logo (there the default is only for screen readers) |
| `loadingProps.textStyle` | `string` | `undefined` | Extra Tailwind classes appended to the text element |
| `loadingProps.children` | `ReactNode` | `undefined` | Custom node rendered instead of the text. Under the logo its default text color is white |
| `loadingProps.containerStyle` | `string` | `undefined` | Extra Tailwind classes appended to the overlay container |
| `loadingProps.overrideStyle` | `object` | `{}` | Per-slot class overrides: `container`, `spinner`, `text` |
| `loadingComponent` | `ReactNode` | `undefined` | When set, replaces the entire default UI |

## CSS Variables

| Variable | Default | Description |
|---|---|---|
| `--color-loading-bg` | `#4B556366` | Background color of the fullscreen overlay with the spinner; `#4B5563CC` with [`accessibleLogin`](../pages/Login.md#accessible-login), while the login page is open |
| `--color-spinner` | `#fff` | Color of the spinner icon |

## Usage

```jsx
import { LoadingProvider, useLoading, Loading } from 'thecore-auth';

function App({ children }) {
  return (
    <LoadingProvider>
      <AppContent>{children}</AppContent>
      {/* Loading overlay sits at root level so it covers everything */}
      <LoadingOverlay />
    </LoadingProvider>
  );
}

function LoadingOverlay() {
  const { isLoading } = useLoading();
  return isLoading && <Loading />;
}

// Trigger loading from anywhere inside the tree
function DataFetcher() {
  const { setIsLoading, setLoadingProps } = useLoading();

  async function fetchData() {
    setLoadingProps({ text: 'Fetching data…', spinner: true });
    setIsLoading(true);
    await api.getData();
    setIsLoading(false);
  }

  return <button onClick={fetchData}>Load</button>;
}
```

## Notes

- The overlay has `role="status"`, also with `overrideStyle`, so screen readers announce its text. The spinner icon is hidden from them. A `loadingComponent` is rendered as it is: add the role yourself.
- `overrideStyle` slot keys: `container`, `spinner`, `text`. When a key is set, the entire default class string for that slot is replaced.
- Extra classes passed via `spinnerStyle`, `textStyle`, and `containerStyle` are **appended** to the defaults, whereas `overrideStyle` **replaces** them.
- `loadingComponent` takes precedence over all other configuration: when it is a non-null ReactNode, the spinner and text are never rendered.
- The logo fades out at the end of a loading only in `DefaultLayout`, which keeps it mounted: `isLoading && <Loading />` removes it at once.
- Place `<Loading />` at the root of your component tree so the fixed overlay covers the full viewport.
