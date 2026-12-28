# LoginForm

> [Versione italiana](../../docs/it/components/LoginForm.md) | [Versión española](../../docs/es/components/LoginForm.md)

## Overview

`LoginForm` is the credential form rendered inside the login card. It has no props: all its state (title, labels, field types, placeholder, button text, style overrides) is consumed from `LoginFormContext` via `useLoginForm()`. Customize the form by calling the setters exposed by the context before rendering.

## Import

```js
import { LoginForm } from 'thecore-auth';
```

## Props

This component accepts **no props**. All configuration is handled through `LoginFormContext`.

| Context value | Type | Default | Description |
|---|---|---|---|
| `title` | `string` | `'Accedi'` | Heading displayed above the email field |
| `label` | `string` | `'Email'` | Label text for the email input |
| `type` | `string` | `'email'` | Input type for the email field |
| `placeholder` | `string` | `'example@example.it'` | Placeholder for the email input |
| `buttonText` | `string` | `'Accedi'` | Text displayed in the submit button |
| `overrideStyle` | `object` | `{}` | Per-slot class overrides (see Notes) |

## CSS Variables

These variables, defined in `src/css/index.css`, control the visual appearance of the form:

| Variable | Default | Description |
|---|---|---|
| `--basis-form` | `50%` | Flex-basis of the form element |
| `--input-form-width` | `70%` | Width of each input container |
| `--text-form-title-size` | `2.25rem` | Font size of the form title |
| `--margin-form-title` | `32px 0` | Margin around the form title |
| `--title-display` | `none` | Whether the title is visible (`block` to show); when hidden it stays available to screen readers |
| `--title-position` | `center` | Text alignment of the title |
| `--justify-primary` | `center` | Justify-content for the button row |
| `--padding-primary-button` | `8px 16px` | Padding of the submit button |
| `--radius-primary-button` | `calc(infinity * 1px)` | Border radius of the submit button |
| `--color-primary` | `#f56907` | Button background color |
| `--color-primary-hover` | `#f88b29` | Button hover background color |
| `--color-primary-text` | `#fff` | Button text color |
| `--shadow-primary` | `…` | Button box-shadow |
| `--shadow-primary-hover` | `…` | Button box-shadow on hover |
| `--shadow-primary-active` | `…` | Button box-shadow on press |
| `--padding-input` | `10px` | Vertical padding of each input field |
| `--input-radius` | `8px` | Border radius of each input field |

With `accessibleLogin: true` some defaults change: see [CSS variables](../css/css-variables.md#accessible-login).

## Usage

```jsx
import { LoginFormProvider, useLoginForm, LoginForm } from 'thecore-auth';

// Inner component that configures the form before it mounts
function ConfiguredForm() {
  const { setTitle, setLabel, setButtonText, setOverrideStyle } = useLoginForm();

  useEffect(() => {
    setTitle('Sign in');
    setLabel('Work email');
    setButtonText('Log in');
    // Override the button slot with a custom Tailwind class
    setOverrideStyle({
      button: 'bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-full',
    });
  }, []);

  return <LoginForm />;
}

// Wrap the consumer with the provider
export default function LoginPage() {
  return (
    <LoginFormProvider>
      <ConfiguredForm />
    </LoginFormProvider>
  );
}
```

## Notes

- `overrideStyle` accepts the following slot keys: `form`, `title`, `containerEmail`, `containerPassword`, `containerButton`, `button`. When a slot key is set, the entire default class string for that slot is replaced (not merged).
- The component is rendered by the `Login` page. Neither it nor `Login` wraps `LoginFormProvider`: mount them inside one.
- The password field is of type `password` and is not configurable via context. Only with the [accessible login](../pages/Login.md#accessible-login) can the user show the typed password, in the way the [`passwordReveal`](../pages/Login.md#password-reveal) key chooses; it starts hidden and is hidden again at every submit.
- One login at a time: a submit while a login is running is ignored, and the submit button is disabled meanwhile. A host app that replaces the button classes through `overrideStyle.button` can style that state with `disabled:` classes.
- After a failed login, once the loader is closed and the form is visible again, the focus moves to the password field, or to the first field when `clearLoginFormOnError` emptied the form.
- The first field is marked as `username` and the password field as `current-password` for password managers; their `name` is `email` and `password`. Automatic capitalization is off on the first field.
- The form must be inside `LoadingProvider`, as `AuthProvider` already requires.
