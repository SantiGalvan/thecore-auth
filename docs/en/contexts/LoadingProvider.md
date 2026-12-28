# LoadingProvider / useLoading

> 🇮🇹 [Italiano](../../it/contexts/LoadingProvider.md) | 🇪🇸 [Español](../../es/contexts/LoadingProvider.md)

## Overview

`LoadingProvider` manages a global loading overlay. It exposes a boolean flag and helpers to show the loader immediately or for a fixed duration. The component rendered as the overlay can be replaced at runtime via `setLoadingComponent`.

---

## Setup

Place `LoadingProvider` inside `ConfigProvider`. Pass your custom loading component as `defaultComponent` if you want to override the default loader.

```jsx
import { ConfigProvider, LoadingProvider } from 'thecore-auth';
import MySpinner from './MySpinner';

function App() {
  return (
    <ConfigProvider>
      <LoadingProvider defaultComponent={<MySpinner />}>
        {/* your app */}
      </LoadingProvider>
    </ConfigProvider>
  );
}
```

If `defaultComponent` is omitted, the library's built-in loader is used: the [logo of the login page](../routing/PackageRoutes.md#loading-screen) on the package routes, a spinner on your own routes. To have the spinner on the package routes too, see [Keeping the spinner](../routing/PackageRoutes.md#keeping-the-spinner).

---

## Hook API

```js
const loading = useLoading();
```

| Value | Type | Description |
|---|---|---|
| `isLoading` | `boolean` | Whether the loading overlay is currently active |
| `setIsLoading` | `(value: boolean \| (prev: boolean) => boolean) => void` | Directly set the loading state; cancels a pending `showLoadingFor` timer |
| `loadingProps` | `object` | Props of the spinner; the [loader with the login logo](../routing/PackageRoutes.md#loading-screen), the default with `PackageRoutes`, ignores them |
| `setLoadingProps` | `(props: object) => void` | Update the loading component's props |
| `loadingComponent` | `ReactElement \| undefined` | The component currently rendered as the loader |
| `setLoadingComponent` | `(component: ReactElement) => void` | Replace the loader component at runtime |
| `showLoadingFor` | `(duration?: number, props?: object) => void` | Show the loader for `duration` ms (default: 2000), then hide automatically; overlapping calls keep it until the latest deadline |

---

## Usage

```jsx
import { useLoading } from 'thecore-auth';

function SaveButton({ onSave }) {
  const { isLoading, setIsLoading, showLoadingFor } = useLoading();

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await onSave();
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickAction = () => {
    // Show loader for exactly 1.5 seconds regardless of when the action finishes
    showLoadingFor(1500);
    performQuickAction();
  };

  return (
    <>
      <button onClick={handleSave} disabled={isLoading}>Save</button>
      <button onClick={handleQuickAction}>Quick action</button>
    </>
  );
}
```

---

## Notes

- `showLoadingFor` hides the loader through a single internal timer, and it never hides it early:
  - **Overlapping calls: the latest deadline wins.** Each call keeps the loader on for at least its own `duration`. A second call that ends later moves the hide to its own deadline; a second call that ends sooner shows its `props` but leaves the earlier, later deadline in place.
  - **`setIsLoading` takes over.** Any `setIsLoading` call (`true`, `false` or an updater function) cancels a pending `showLoadingFor` timer, so the loader then stays as you set it until you change it again. A `showLoadingFor` called afterwards starts a new timer and hides the loader at its own deadline.
  - The timer is cleared when `LoadingProvider` unmounts.
- `setIsLoading` keeps the same identity across renders, like a `useState` setter, so it is safe in effect dependency lists.
- `loadingProps` is reset to `{}` on each `showLoadingFor` call (or to the `props` argument if provided).
- The `LoadingProvider` accepts `children` and `defaultComponent` as props. `defaultComponent` sets the initial value of `loadingComponent` state.
