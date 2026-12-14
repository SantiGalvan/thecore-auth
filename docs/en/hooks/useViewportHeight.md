# useViewportHeight

> [Versione italiana](../../it/hooks/useViewportHeight.md) | [Versión española](../../es/hooks/useViewportHeight.md)

## Overview

`useViewportHeight` solves the "100vh problem" on mobile browsers where the address bar shrinks and grows, causing layout jumps. It sets the CSS custom property `--vh` (equal to 1% of the actual visible viewport height) and optionally returns the raw pixel values for use in JavaScript.

## Import

```js
import { useViewportHeight } from 'thecore-auth';
```

## Parameters

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `options` | `{ getValues?: boolean }` | `{ getValues: false }` | When `getValues` is `true`, the hook also tracks the viewport height in React state and returns numeric values. |

## Return value

When `options.getValues` is `false` (default):

| Type | Description |
|------|-------------|
| `null` | Returns nothing. Only the `--vh` CSS property is updated. |

When `options.getValues` is `true`:

| Key | Type | Description |
|-----|------|-------------|
| `height` | `number` | Current visible viewport height in pixels. |
| `vh` | `number` | `height * 0.01` — equivalent to `1vh` in pixels. |

The values are measured already on the first render: the hook no longer returns `height: 0` before its first measurement (#351).

## Usage

```jsx
import { useViewportHeight } from 'thecore-auth';

// CSS-only usage — no JS values needed
function AppLayout({ children }) {
  useViewportHeight(); // sets --vh, returns null

  return (
    // Use calc(var(--vh) * 100) instead of 100vh in CSS
    <div style={{ height: 'calc(var(--vh, 1vh) * 100)' }}>
      {children}
    </div>
  );
}

// JS values usage — e.g. for canvas sizing
function FullscreenCanvas() {
  const { height, vh } = useViewportHeight({ getValues: true });

  return (
    <canvas
      width={window.innerWidth}
      height={height}
      style={{ display: 'block' }}
    />
  );
}
```

## Notes

- `--vh` is set on `document.documentElement`, so it is available globally in your CSS as `var(--vh)`. Use `calc(var(--vh) * 100)` where you would normally write `100vh`.
- The hook uses `window.visualViewport.height` when available (modern browsers), falling back to `window.innerHeight`.
- The height is measured on mount and on the window's `resize` and `orientationchange` events only. Those listeners are registered on mount and removed on unmount.
- `--vh` does **not** follow the on-screen keyboard. On iOS Safari and on Chrome for Android, opening the keyboard shrinks only the visual viewport and fires no window `resize`, so `--vh` (and the returned `height`/`vh`) keeps the height without the keyboard. This is intended: layouts sized with `--vh`, the built-in login pages included, do not shrink while the user types.
- Limit: because the value read is the visual viewport, a window `resize` that happens while the keyboard is open, or while the page is pinch-zoomed, records the reduced height until the next window `resize` or `orientationchange`.
- When `getValues` is `false`, no React state is updated on resize, keeping re-renders to zero. Only switch to `{ getValues: true }` when you genuinely need numeric values in JavaScript.
