# SmartLogin

> [Italiano](../../it/pages/SmartLogin.md) | [Español](../../es/pages/SmartLogin.md)

> **Deprecated.** `SmartLogin` is removed at 1.0.0 ([ADR 0018](../adr/0018-accessible-login-is-opt-in.md), point 7). Use [`Login`](Login.md), which has the same visual options. On the first render of each page load it logs one `console.warn` naming `Login` and 1.0.0.

## Overview

`SmartLogin` renders `Login` and translates its own props to the ones of `Login`. Everything else, autologin and its fallbacks included, is described in [Login](Login.md).

## Import

```js
import { SmartLogin } from 'thecore-auth';
```

## Props

| Name | Type | Default | On `Login` |
|------|------|---------|------------|
| `Logo` | `React.ComponentType` | `undefined` | `Logo` |
| `backgroundSrc` | `string` | the `--bg-image` CSS variable | `backgroundSrc` |
| `overlayOpacity` | `number` | `0.5` | `backgroundOpacity` |
| `overlayColor` | `string` | `'#f1f1f1'` | `backgroundColor` |
| `cardVariant` | `'solid' \| 'glass' \| 'minimal'` | `'solid'` | `cardVariant`; `'minimal'` looks like `'solid'` |
| `cardPosition` | `'center' \| 'left' \| 'right'` | `'center'` | `cardPosition` |
| `logoPosition` | `'left' \| 'top'` | `'left'` | `logoPosition` |
| `animateEntrance` | `boolean` | `true` | `animateEntrance`, off by default there |
| `showPasswordToggle` | `boolean` | `true` | No equivalent. `false`, or any falsy value, removes the show-password control, whatever `passwordReveal` says; otherwise [`accessibleLogin` and `passwordReveal`](Login.md#accessible-login) decide |

`SmartLogin` always draws the line between logo and form: on `Login` it is `showDivider`, off by default. It has no `AutoLoginFallback` prop: to replace the default autologin fallback, use `Login`.

## Moving to Login

On the default routes, remove your own login route and pass the options to `PackageRoutes`:

```jsx
// Before
<SmartLogin Logo={Logo} backgroundSrc="/images/office.jpg" overlayOpacity={0.6} cardVariant="glass" />

// After
<PackageRoutes
  logoImg={Logo}
  loginProps={{
    backgroundSrc: '/images/office.jpg',
    backgroundOpacity: 0.6,
    cardVariant: 'glass',
    showDivider: true,
    animateEntrance: true,
  }}
/>
```

In a custom routing tree, render `Login` with the same props. If you used `showPasswordToggle={false}`, leave `passwordReveal` out of `config.json`, or set it to `"never"`: there is no show-password control by default.

## What changed in 0.0.243

Until 0.0.242 `SmartLogin` was a page of its own. Now it behaves as `Login`:

- It runs autologin and shows its fallback, or the form with the credential login fallback.
- The show-password control exists only with `accessibleLogin` on and `passwordReveal` set to `"timed"` or `"toggle"`.
- Every key of `overrideStyle` replaces the default classes of its slot, and `container` applies too.
- `cardVariant="minimal"` looks like `"solid"`.
- The browser stops a submit with empty or invalid fields.
- The submit button shows no spinner: the loader already covers the form.
- The page id is `login-page`, and the field ids are `user-email` and `password`: update CSS rules and tests that use the old ones, or the `lp-*` classes.
- On a portrait screen at least 640px wide (a tablet), the logo is beside the form: the old page always put it on top. Pass `logoPosition="top"` to keep it there. Below 640px it is always on top, in landscape too.
- With the logo above the form, the logo is no longer faded, has no line below it and can be larger: up to `--login-logo-max-width` and 20% of the height on wide screens, instead of 160×90px.
- Without a `Logo`, its half of the card stays empty, instead of the form taking the center.
- During a login the fields are no longer disabled: the loader covers them, and a second submit is ignored.
- The page no longer adds `role` and `aria-label` to the page, the form, the version and the logo: give the logo a name in your component if you need it.
