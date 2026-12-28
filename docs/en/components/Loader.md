# Loader

> [Versione italiana](../../docs/it/components/Loader.md) | [Versión española](../../docs/es/components/Loader.md)

## Overview

`Loader` is a full-screen animated overlay shown during initial app load. It reads `isLoading` from `LoadingContext` and `customLoginTimeout` from `ConfigContext`. The overlay fades in when loading starts and fades out (300 ms) when loading ends; once the fade-out is over, the overlay is removed from the page, so it no longer covers it. While nothing is loading, `Loader` renders nothing. While autologin runs, it is visible on the login page even though `isLoading` is false, when it is the loading component of `LoadingProvider` (`defaultComponent` or `setLoadingComponent`), also inside a component of yours. Screen readers announce it. A random gradient is picked from a built-in palette on each mount; the palette can be replaced or extended via props.

On the default routes you do not need to mount it: [`PackageRoutes`](../routing/PackageRoutes.md#loading-screen) already shows it as the loading screen, with the logo of the login page.

## Import

```js
import { Loader } from 'thecore-auth';
```

## Props

| Name | Type | Default | Required | Description |
|---|---|---|---|---|
| `gradients` | `string[]` | `undefined` | No | Replaces the entire built-in gradient list. If omitted, the default palette (plus `moreGradients`) is used |
| `moreGradients` | `string[]` | `undefined` | No | Additional Tailwind gradient classes appended to the built-in list |
| `containerSize` | `string` | `undefined` | No | Tailwind size classes passed to the inner `LogoLoader` container. If omitted, the logo loader is 420px, or smaller on narrow and low screens (at most 90% of the width and of the height) |
| `overlayStyle` | `string` | `undefined` | No | Replaces the default overlay positioning classes (`fixed top-0 … flex items-center justify-center z-999 transition-opacity duration-300`) |
| `NewLogoLoader` | `ComponentType` | `undefined` | No | Custom component rendered instead of `LogoLoader`. It brings its own text for screen readers, if any |
| `Logo` | `ComponentType` | `undefined` | No | SVG/image component passed to `LogoLoader` as the centered logo |
| `spinnerColor` | `string` | `'#60A5FA'` | No | Stroke color of the SVG ring in `LogoLoader` |
| `text` | `string` | `undefined` | No | Text under the logo, in a dark color; the logo loader gets smaller on low screens to make room for it. It replaces the text for screen readers |

## CSS Variables

`Loader` itself does not use CSS variables. The fade animation relies on Tailwind opacity utilities and the SVG ring animation is defined in `src/css/loader.css`:

| Class | Animation |
|---|---|
| `animate-spin-slow` | 360° rotation, 2.2 s, linear, infinite |

When the user asks for reduced motion (`prefers-reduced-motion: reduce`), the ring stands still and the logo pulses slowly in opacity.

## Accessibility

- The overlay has `role="status"` and, without `text`, a "Caricamento..." text only for screen readers; the logo and the ring are hidden from them.
- With `NewLogoLoader` the role stays, but no text is added: put one in your component if it shows none.

## Usage

```jsx
import { Loader } from 'thecore-auth';
import MyLogo from './assets/MyLogo.svg?react';

// Place once at the root of your app, inside LoadingProvider
function App({ children }) {
  return (
    <LoadingProvider>
      <Loader
        Logo={MyLogo}
        spinnerColor="#6366f1"
        containerSize="h-[300px] w-[300px]"
        moreGradients={[
          'bg-gradient-to-br from-indigo-500 via-purple-400 to-pink-300',
        ]}
      />
      {children}
    </LoadingProvider>
  );
}
```

### Replace the entire logo area

```jsx
function CustomSpinner() {
  return <div className="h-20 w-20 rounded-full border-4 border-white animate-spin" />;
}

<Loader NewLogoLoader={CustomSpinner} />
```

### Extend the gradient palette

```jsx
<Loader
  moreGradients={[
    'bg-gradient-to-br from-rose-400 via-orange-300 to-yellow-200',
    'bg-gradient-to-br from-teal-300 via-cyan-400 to-sky-500',
  ]}
  Logo={MyLogo}
/>
```

## Notes

- The gradient is chosen randomly at mount time using `Math.random()` — each page refresh may display a different gradient.
- The fade-out duration (300 ms) is hardcoded: the overlay is removed from the page 300 ms after loading ends, whatever transition `overlayStyle` sets. A longer transition in `overlayStyle` is cut off at 300 ms; a shorter one ends before the overlay is removed.
- Since `Loader` renders nothing while nothing is loading, it can stay mounted at the app root, with no `isLoading && <Loader />` guard; a guard removes it at once, without the fade-out, and also hides it during autologin, which does not turn `isLoading` on.
- During the fade-out the overlay no longer receives clicks: they reach the page below.
- The logo fills the ring and is cropped to a circle. The blue palette and ring are the defaults of `Loader` used directly; the loading screen of `PackageRoutes` has [warm ones](../routing/PackageRoutes.md#loading-screen).
- `Loader` is designed for the initial authentication/login loading flow. For in-page spinners, use `Loading` or `LoadingComponent` instead.
- `customLoginTimeout` from `ConfigContext` is listed as an effect dependency to allow the host app to reset the loader cycle; it does not directly control the timeout.
