# LoginFormProvider / useLoginForm

> 🇮🇹 [Italiano](../../it/contexts/LoginFormProvider.md) | 🇪🇸 [Español](../../es/contexts/LoginFormProvider.md)

## Overview

`LoginFormProvider` manages the state of the login form: field values, labels, placeholder text, button copy, and card/logo style classes. It wraps `AuthProvider`'s `login` function and clears the form by the login outcome: the password after a successful login, both fields after a failed one when the `clearLoginFormOnError` config flag is on. It must be nested inside both `AuthProvider` and `ConfigProvider`.

---

## Setup

Place `LoginFormProvider` inside `AuthProvider` and `ConfigProvider`.

```jsx
import {
  ConfigProvider,
  AlertProvider,
  LoadingProvider,
  AuthProvider,
  LoginFormProvider,
} from 'thecore-auth';

function App() {
  return (
    <ConfigProvider>
      <AlertProvider>
        <LoadingProvider>
          <AuthProvider>
            <LoginFormProvider>
              {/* login page components */}
            </LoginFormProvider>
          </AuthProvider>
        </LoadingProvider>
      </AlertProvider>
    </ConfigProvider>
  );
}
```

### Provider props

Every prop is optional and sets only the **initial value** of the matching `useLoginForm` state. A
prop changed after mount is not applied: use the setters of `useLoginForm` to change a value later.

```jsx
<LoginFormProvider title="Sign in" label="Username" type="text" buttonText="Log in">
  {/* login page */}
</LoginFormProvider>
```

| Prop | Type | Default | Description |
|---|---|---|---|
| `title` | `string` | `'Accedi'` | Form card title |
| `label` | `string` | `'Email'` | Identifier field label |
| `type` | `string` | `'email'` | Identifier field input type |
| `placeholder` | `string` | `'example@example.it'` | Identifier field placeholder |
| `buttonText` | `string` | `'Accedi'` | Submit button text |
| `styleCardForm` | `string` | — | Classes added to the form card |
| `styleContainerLogo` | `string` | — | Classes added to the logo container |
| `styleLogo` | `string` | — | Classes added to the logo |
| `overrideStyle` | `object` | `{}` | Per-slot class strings that replace the defaults |
| `customVersion` | `string` | `null` | Version shown in place of the app version |

The logo is not a provider prop: pass it to the page with its `Logo` prop (`Login`, `SmartLogin`).

---

## Hook API

```js
const loginForm = useLoginForm();
```

| Value | Type | Description |
|---|---|---|
| `title` | `string` | Card title (default: `'Accedi'`) |
| `setTitle` | `(value: string) => void` | Override the card title |
| `label` | `string` | Input label (default: `'Email'`) |
| `setLabel` | `(value: string) => void` | Override the input label |
| `type` | `string` | Input type (default: `'email'`) |
| `setType` | `(value: string) => void` | Override the input type (e.g. `'text'` for a username field) |
| `placeholder` | `string` | Input placeholder (default: `'example@example.it'`) |
| `setPlaceholder` | `(value: string) => void` | Override the placeholder |
| `buttonText` | `string` | Submit button label (default: `'Accedi'`) |
| `setButtonText` | `(value: string) => void` | Override the button label |
| `formData` | `{ email: string, password: string }` | Controlled form values |
| `setFormData` | `(data: object) => void` | Replace the entire form data object |
| `changeData` | `(key: string, value: string) => void` | Update a single field in `formData` |
| `handleLogin` | `(e: FormEvent) => Promise<boolean>` | Calls `login(e, formData)` and, once it ends, clears the form by its outcome. Resolves to that outcome: `true` when the user is logged in |
| `LogoImg` | `any` | Stored value only (default: `undefined`). Neither `Login` nor `SmartLogin` renders it: pass the logo with the page's `Logo` prop |
| `setLogoImg` | `(value: any) => void` | Set `LogoImg` |
| `styleCardForm` | `string \| undefined` | Classes added to the form card |
| `setStyleCardForm` | `(classes: string) => void` | Set the form card classes |
| `styleContainerLogo` | `string \| undefined` | Classes added to the logo container |
| `setStyleContainerLogo` | `(classes: string) => void` | Set the logo container classes |
| `styleLogo` | `string \| undefined` | Classes added to the logo |
| `setStyleLogo` | `(classes: string) => void` | Set the logo classes |
| `overrideStyle` | `object` | Per-slot class strings that replace the default classes (default: `{}`); slot keys in the `Login`, `SmartLogin` and `LoginForm` docs |
| `setOverrideStyle` | `(style: object) => void` | Set the per-slot class overrides |
| `customVersion` | `string \| null` | Custom version string displayed in the login card (default: `null`, shows package version) |
| `setCustomVersion` | `(version: string \| null) => void` | Override the displayed version string |

---

## Usage

```jsx
import { useLoginForm } from 'thecore-auth';
import { useEffect } from 'react';

function CustomLoginPage() {
  const {
    setTitle,
    setLabel,
    setPlaceholder,
    setButtonText,
    handleLogin,
    formData,
    changeData,
  } = useLoginForm();

  useEffect(() => {
    // Customize the login form appearance on mount
    setTitle('Welcome back');
    setLabel('Username');
    setPlaceholder('your.username');
    setButtonText('Sign in');
  }, []);

  return (
    <form onSubmit={handleLogin}>
      <label>{/* label rendered by LoginForm */}</label>
      <input
        value={formData.email}
        onChange={e => changeData('email', e.target.value)}
      />
      <input
        type="password"
        value={formData.password}
        onChange={e => changeData('password', e.target.value)}
      />
      <button type="submit">Sign in</button>
    </form>
  );
}
```

---

## Notes

- `formData` uses the key `email` for the identifier field even when `type` is set to `'text'` — the key name does not change.
- `handleLogin` waits for `login` and clears the form only once its outcome is known: while the login is pending the fields keep what the user typed. A successful login always empties the password and keeps the email, whatever `clearLoginFormOnError` says, so no password stays in the form (the provider usually wraps the whole app and outlives the login page). A failed login empties both fields when `clearLoginFormOnError` is `true`, and keeps them otherwise. `Login` and `SmartLogin` both submit through `handleLogin`.
- `LoginForm` (the UI component) reads from this context automatically — mount it inside `LoginFormProvider` and it will be wired up with no extra props.
- `Login` and `SmartLogin` do not wrap `LoginFormProvider`: mount them inside it, or `useLoginForm` throws `Non puoi modificare La login`.
