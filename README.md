# thecore-auth — Documentation (English)

> 🇮🇹 [Documentazione in Italiano](https://github.com/SantiGalvan/thecore-auth/blob/main/DOCUMENTATION_IT.md) | 🇪🇸 [Documentación en Español](https://github.com/SantiGalvan/thecore-auth/blob/main/DOCUMENTATION_ES.md)

> Version: 0.0.240 | License: MIT | Author: Santiago Galvan

---

## What is thecore-auth?

**thecore-auth** is a React library that provides a complete authentication system based on **JWT (JSON Web Tokens)**, integrated with **React Router** and built for the **thecore** architecture pattern.

It ships ready-to-use:
- JWT login / logout with automatic token refresh
- Context providers for auth, loading, alerts, modals, forms, and routing
- A set of UI components (login form, modal, inputs, loaders, alerts)
- Utility hooks for device detection, form management, IndexedDB, and more
- Re-exports of the whole React Router API, so the app and the package share one router copy

---

## Installation

### 1. Create a new React project with Vite

```bash
npm create vite@latest my-app -- --template react
cd my-app
npm install
```

### 2. Install thecore-auth

```bash
npm install thecore-auth
```

### 3. Import the CSS

In your main CSS file (e.g. `src/index.css`) add:

```css
@import url('../node_modules/thecore-auth/dist/thecore-auth.css');
```

Or in `src/main.jsx`:

```jsx
import 'thecore-auth/dist/thecore-auth.css';
```

---

## Required Configuration

Create a file `public/config.json` in your project. This file is loaded at runtime and drives the entire auth system:

```json
{
  "baseUri": "https://api.myapp.com",
  "authenticatedEndpoint": "/auth/login",
  "usersEndpoint": "/auth/me",
  "heartbeatEndpoint": "/auth/refresh",
  "firstPrivatePath": "/dashboard",
  "firstPrivateTitle": "Dashboard",
  "defaultTitle": "My App",
  "infiniteSession": false,
  "timeDeducted": 60000,
  "renewTokenFromResponse": false,
  "alertTimeout": 4000,
  "axiosErrors": {
    "unauthorized": "Session expired. Please log in again.",
    "notFound": "Resource not found.",
    "defaultMessage": "An unexpected error occurred."
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "backendToken": "",
  "isDebug": false,
  "environmentInfoLog": false,
  "isDevelopment": false,
  "hasSessionKey": false,
  "appKey": "myapp",
  "useCustomLoginTimeout": false,
  "customLoginTimeout": 10000,
  "stopLoaderOnFinish": true,
  "timerInfiniteSession": "",
  "customDeviceType": "",
  "sileoToastEnabled": false,
  "sileoToastConfig": {
    "position": "bottom-center",
    "options": {
      "fill": "#000000",
      "duration": 2000,
      "styles": {
        "title": "text-white font-semibold",
        "description": "text-white/75",
        "badge": "bg-white/20"
      }
    }
  },
  "pwa": {
    "enabled": false,
    "promptOnLoad": false,
    "customPrompt": false
  },
  "routes": [
    { "path": "/dashboard", "title": "Dashboard" },
    { "path": "/profile", "title": "Profile" }
  ],
  "configRoutes": []
}
```

| Key | Type | Description |
|-----|------|-------------|
| `baseUri` | `string` | Base URL of the backend API |
| `authenticatedEndpoint` | `string` | Login endpoint path |
| `usersEndpoint` | `string` | Endpoint to fetch the authenticated user |
| `heartbeatEndpoint` | `string` | Endpoint to refresh the JWT token |
| `firstPrivatePath` | `string` | Redirect path after successful login |
| `firstPrivateTitle` | `string` | Title of the first private page |
| `infiniteSession` | `boolean` | If `true`, session never expires |
| `timeDeducted` | `number` | Milliseconds to subtract from token expiry for early refresh |
| `trustedOrigins` | `string[]` | Origins, besides the one of `baseUri`, that receive the session token and may renew it. When present (even `[]`), requests to any other origin go out without the token and their `Token` header is ignored. Missing: no restriction, as before; **from 1.0.0 missing means `[]`**. Invalid entries are ignored with a warning |
| `renewTokenFromResponse` | `boolean` | If `true`, every successful (2xx) response carrying a new session token in the `Token` header replaces the current one, so the session lasts as long as the user keeps using the app. Missing or `false` disables it. Never replaces the backend token; a credential login fallback session is renewed |
| `alertTimeout` | `number` | Duration (ms) to show alert notifications |
| `axiosErrors` | `object` | Custom error messages for 401, 404, and generic errors |
| `clearLoginFormOnError` | `boolean` | Clear both login form fields (email and password) after a failed login. A successful login always clears the password |
| `autoLogin` | `boolean` | Enable machine-to-machine auto-login |
| `autoLoginCredentialFallback` | `boolean` | With `autoLogin` on, a failed auto-login shows the login form plus an auto-login retry button instead of the auto-login fallback (default `false`, ignored when `autoLogin` is off) |
| `backendToken` | `string` | Token used for auto-login. **⚠️ Public and never expiring:** anyone who can load the app can read it from `config.json`. Leave it empty unless you use `autoLogin`, limit on the backend what it authorizes, and rotate it ([threat model](docs/en/security/threat-model.md#2-backend-token-public-and-never-expiring)) |
| `isDebug` | `boolean` | Enable debug logging to console |
| `sileoToastEnabled` | `boolean` | Enable Sileo mobile toast notifications |
| `sileoToastConfig` | `object` | Sileo toast options: `position`, `options.fill`, `options.duration`, `options.styles` |
| `hasSessionKey` | `boolean` | Generate a unique session key per browser tab |
| `appKey` | `string` | App prefix for the session key |
| `isDevelopment` | `boolean` | Development mode flag |
| `defaultTitle` | `string` | Default browser tab title |
| `routes` | `array` | Array of `{ path, title }` for automatic page title updates |
| `configRoutes` | `array` | Additional custom routes injected by the package |
| `tokenLog` | `boolean` | **Deprecated, removed in 1.0.0.** No effect: the session token and the backend token are never written to the console. When `true`, one console warning per page load asks you to remove the key |
| `environmentInfoLog` | `boolean` | Log every `useEnvironmentInfo` read to the console (debug); missing or `false` disables logging |
| `showHeaderButton` | `boolean` | **Deprecated, removed in 1.0.0.** Shows the back button of the deprecated `Header` away from `home/:id`. When the key is in the effective config, one console warning per page load asks you to handle it in your host app (with `AppHeader`, pass `showBack`) |
| `useCustomLoginTimeout` | `boolean` | Enable a custom timeout for the login request |
| `customLoginTimeout` | `number` | Timeout (ms) for the login request when `useCustomLoginTimeout` is `true` |
| `stopLoaderOnFinish` | `boolean` | Stop the global loader when SmartLogin finishes its intro animation |
| `timerInfiniteSession` | `string` | Cron-like string for infinite-session heartbeat scheduling |
| `customDeviceType` | `string` | Override the detected device type (`'mobile'`, `'tablet'`, `'desktop'`) |
| `pwa` | `object` | PWA install prompt config: `enabled`, `promptOnLoad`, `customPrompt` |

---

## Quick Start — Complete Setup

### `src/main.jsx`

```jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  ConfigProvider,
  LoadingProvider,
  AlertProvider,
  AuthProvider,
  LoginFormProvider,
  ModalProvider
} from 'thecore-auth';
import App from './App.jsx';
import 'thecore-auth/dist/thecore-auth.css';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ConfigProvider>
        <LoadingProvider>
          <AlertProvider>
            <AuthProvider>
              <LoginFormProvider>
                <ModalProvider>
                  <App />
                </ModalProvider>
              </LoginFormProvider>
            </AuthProvider>
          </AlertProvider>
        </LoadingProvider>
      </ConfigProvider>
    </BrowserRouter>
  </StrictMode>
);
```

### `src/App.jsx`

```jsx
import { PackageRoutes, RouteProvider } from 'thecore-auth';

// Your private pages
import Dashboard from './pages/Dashboard';

// Define your private routes
const privateRoutes = [
  { path: '/dashboard', element: <Dashboard /> }
];

export default function App() {
  return (
    <RouteProvider privateRoutes={privateRoutes} publicRoutes={[]}>
      <PackageRoutes
        firstPrivateElement={<Dashboard />}
      />
    </RouteProvider>
  );
}
```

---

## Context Providers & Hooks

### ConfigProvider / useConfig

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/contexts/ConfigProvider.md)

Loads and exposes the runtime `config.json` configuration. Also provides IndexedDB utilities and the current date helper.

```jsx
import { useConfig } from 'thecore-auth';

function MyComponent() {
  const { config, version, setCurrentDate, getDataIndexedDB } = useConfig();

  return <p>API base: {config.baseUri}</p>;
}
```

**Returned values:**

| Name | Type | Description |
|------|------|-------------|
| `config` | `object` | All values from `config.json` |
| `version` | `string` | Package version |
| `setCurrentDate()` | `function` | Returns current date as `dd/mm/yyyy hh:mm:ss` |
| `openIndexedDB(db, store)` | `function` | Open an IndexedDB connection |
| `getDataIndexedDB(db, store, key)` | `function` | Read a value from IndexedDB |
| `setDataIndexedDB(db, store, data)` | `function` | Write a value to IndexedDB |
| `generateUniqueId(db, store)` | `function` | Generate a unique numeric ID |
| `setDataWithAutoId(db, store, data)` | `function` | Save data with an auto-generated ID |
| `activity` | `object` | User activity info (visibility, focus) |
| `sessionKey` | `string \| undefined` | Unique session key (if `hasSessionKey: true`) |
| `deviceConfig` | `object \| null` | The device config stored on this device, or `null` |
| `saveDeviceConfig(input)` | `function` | Store a device config (object, JSON string, or picked `File`) and apply it at once |
| `clearDeviceConfig()` | `function` | Remove the device config and go back to the bundled `config.json` |

**Device config (optional).** A host app can let each device use its own `config.json`: pass the file
the user picks (for example from `ConfigFileReaderAllBrowser`) to `saveDeviceConfig`. Its keys
override the same keys of the bundled `/config.json`; the others keep their bundled value. It is
stored in IndexedDB and applied again on every start; with a device config stored, the app starts
even when `/config.json` is missing. Ask for the file before login: saving does not touch the
current session. See the [full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/contexts/ConfigProvider.md#device-config).

---

### AuthProvider / useAuth

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/contexts/AuthProvider.md)

Manages JWT authentication state, token refresh, and login/logout.

```jsx
import { useAuth } from 'thecore-auth';

function Header() {
  const { isAuthenticated, logout } = useAuth();

  return isAuthenticated
    ? <button onClick={logout}>Logout</button>
    : <p>Not logged in</p>;
}
```

**Returned values:**

| Name | Type | Description |
|------|------|-------------|
| `isAuthenticated` | `boolean \| null` | Auth state (`null` = loading) |
| `autoLoginError` | `Error \| null` | Set when auto-login fails |
| `retryAutoLogin()` | `function` | Run auto-login again without reloading the page, after it failed |
| `isCredentialLogin` | `boolean` | With `autoLoginCredentialFallback`, `true` after a login through the form, until the next auto-login retry |
| `login(e?, formData)` | `function` | Submit login credentials |
| `logout()` | `function` | Clear session and redirect to login |
| `createAxiosInstances(...)` | `function` | Create axios instance with Bearer token |
| `fetchHeartbeat()` | `function` | Manually refresh the JWT token |
| `getTokenExpiry(token?)` | `function` | Get remaining ms before token expires |
| `checkTokenValidity(token)` | `function` | Returns `true` if token is still valid |
| `timeoutToken` | `number` | Ms until next token refresh |
| `sessionTimeout` | `number` | Ms until session expires |

**Response token renewal** (`renewTokenFromResponse: true`): every 2xx response of an instance from `createAxiosInstances` that carries a new session token in the `Token` header replaces the current token, and the expiring-session logout moves to the new token's expiry. Responses are ignored when the stored credential is not a valid session token (none yet, expired or invalid, or the backend token of an autologin installation, which is never replaced; a credential login fallback session is renewed), and when the header holds the current token or is not a JWT with a future `exp`. The backend must expose the header through CORS (`Access-Control-Expose-Headers: Token`), otherwise the browser hides it and nothing is renewed. Instances created directly with `fetchAxiosConfig` renew only if you pass `{ config: useConfig(), onTokenRenewed }` as its fifth argument ([reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/utils/fetchAxiosConfig.md)).

**Trusted origins** (`trustedOrigins` in `config.json`): add the key to restrict where an instance from `createAxiosInstances` sends the session token. The trusted origins are the origin of `baseUri` plus the origins you list; origins are compared by scheme, host and port, and relative URLs count as the origin of `baseUri`. A request to any other origin goes out without `Authorization` (it is not blocked), and with `renewTokenFromResponse: true` a new token is adopted only from a response of a trusted origin. `"trustedOrigins": []` trusts only `baseUri`; list a second backend you call with the same instance, for example `"trustedOrigins": ["https://reports.example.com"]`. An entry that is not a valid origin is ignored with a console warning. Without the key the instance behaves as before: it sends the token to every origin and adopts a renewed token from any 2xx response, so use it only toward backends you trust and a plain `axios.create()` (from the `axios` re-export) for third-party URLs. **From 1.0.0 a missing `trustedOrigins` means `[]`**: add the key now, listing every other backend you call with the instance. Instances created directly with `fetchAxiosConfig` follow the same rule.

**Axios error texts from code** (`getAxiosErrorMessage` prop): pass a function to `AuthProvider` to decide the text of each axios error alert, for example from your i18n layer. It receives the status and the full axios error (error codes in the body are reachable) and runs at alert time, so a language change shows up in the next alert. It applies to the package's own requests too (login, heartbeat, autologin).

```jsx
<AuthProvider
  getAxiosErrorMessage={(status, error) => {
    if (status === 401) return t('errors.sessionExpired');
    if (error.response?.data?.code) return t(`errors.${error.response.data.code}`);
    return undefined;
  }}
>
```

| Return value | Alert |
|---|---|
| Non-empty string | Shown verbatim, without the status suffix |
| `undefined` | The `config.json` text (`axiosErrors.unauthorized` / `notFound` / `defaultMessage`) |
| `null` or `''` | No alert; `onUnauthorized` / `onNotFound` / `onGenericError` still run |

Without the prop, alerts are unchanged. Instances created directly with `fetchAxiosConfig` take the same function as `{ config: useConfig(), getErrorMessage }` in its fifth argument.

**Device config and requests**: every instance from `createAxiosInstances`, and the requests of `AuthProvider` itself (login, heartbeat), use the effective config, so a device config that sets `baseUri`, `axiosErrors` or `trustedOrigins` applies to them, and a device config alone is enough to log in. Instances created directly with `fetchAxiosConfig` read only the bundled `/config.json` unless you pass `{ config: useConfig() }` in its fifth argument; **from 1.0.0 that config is required** ([reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/utils/fetchAxiosConfig.md)).

**Session expired alert text from code** (`getSessionExpiredMessage` prop): pass a function to `AuthProvider` to decide the text of the session expired alert, for example to match your 401 text. It covers every session that ends because it expired: an expiring session whose session token runs out (`infiniteSession: false`), a stored session token that has already expired when the page reloads (either session mode), and a heartbeat that renews an infinite session without returning a session token. It takes no arguments and runs at alert time, so a language change shows up in the next alert.

```jsx
<AuthProvider getSessionExpiredMessage={() => t('errors.sessionExpired')}>
```

| Return value | Alert |
|---|---|
| Non-empty string | Shown verbatim |
| `undefined` | The default text, `Sessione scaduta` |
| `null` or `''` | No alert; the logout still happens |

Without the prop, the alert is unchanged. The invalid token alert (`Token non valido`) is not affected.

---

### LoadingProvider / useLoading

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/contexts/LoadingProvider.md)

Global loading spinner visible over the entire application.

```jsx
import { useLoading } from 'thecore-auth';

function SaveButton() {
  const { setIsLoading } = useLoading();

  const handleSave = async () => {
    setIsLoading(true);
    await saveData();
    setIsLoading(false);
  };

  return <button onClick={handleSave}>Save</button>;
}
```

**Returned values:**

| Name | Type | Description |
|------|------|-------------|
| `isLoading` | `boolean` | Current loading state |
| `setIsLoading(bool)` | `function` | Show or hide the spinner |
| `showLoadingFor(ms?, props?)` | `function` | Show spinner for a fixed duration |
| `loadingProps` | `object` | Props passed to `Loading` component |

---

### AlertProvider / useAlert

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/contexts/AlertProvider.md)

Displays in-app notifications of type `danger`, `info`, `success`, or `warning`.

```jsx
import { useAlert } from 'thecore-auth';

function SubmitForm() {
  const { activeAlert } = useAlert();

  const handleSubmit = async () => {
    try {
      await submitData();
      activeAlert('success', 'Data saved successfully!');
    } catch {
      activeAlert('danger', 'Something went wrong.');
    }
  };

  return <button onClick={handleSubmit}>Submit</button>;
}
```

**Returned values:**

| Name | Type | Description |
|------|------|-------------|
| `showAlert` | `boolean` | Whether the alert is visible |
| `typeAlert` | `string` | Alert type (`danger`, `info`, `success`, `warning`) |
| `messageAlert` | `string` | Alert message text |
| `activeAlert(type, message)` | `function` | Show an alert |
| `closeAlert()` | `function` | Dismiss the current alert |

The alert is drawn by `DefaultLayout`, which `PackageRoutes` mounts for you. If your app declares its own routes, see [Using your own routes](#using-your-own-routes).

---

### ModalProvider / useModal

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/contexts/ModalProvider.md)

Centralized modal system supporting `submit`, `delete`, and `custom` modal types.

```jsx
import { useModal } from 'thecore-auth';

function UserList() {
  const { openModal, closeModal } = useModal();

  const handleDelete = (user) => {
    openModal({
      type: 'delete',
      title: 'Delete user',
      item: user,
      onConfirm: async () => {
        await deleteUser(user.id);
        closeModal();
      }
    });
  };

  return <button onClick={() => handleDelete(user)}>Delete</button>;
}
```

**`openModal` options:**

| Property | Type | Description |
|----------|------|-------------|
| `type` | `'submit' \| 'delete' \| 'custom'` | Modal behavior type |
| `title` | `string` | Modal header title |
| `component` | `ReactNode` | Content to render inside the modal |
| `modalData` | `object` | Initial form data |
| `onConfirm` | `function` | Confirm callback |
| `onCancel` | `function` | Cancel callback |
| `formId` | `string` | ID of the form inside the modal |
| `item` | `any` | Entity the modal is acting upon |
| `style` | `object` | Custom styles |

---

### LoginFormProvider / useLoginForm

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/contexts/LoginFormProvider.md)

Manages the login form state and customization options.

```jsx
import { LoginFormProvider } from 'thecore-auth';

<LoginFormProvider
  title="Sign In"
  label="Email address"
  buttonText="Log in"
>
  {/* children */}
</LoginFormProvider>
```

**Provider props** (all optional; each sets only the initial value, change it later with the `useLoginForm` setters):

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | `string` | `'Accedi'` | Form card title |
| `label` | `string` | `'Email'` | Email field label |
| `type` | `string` | `'email'` | Email field input type |
| `placeholder` | `string` | `'example@example.it'` | Email field placeholder |
| `buttonText` | `string` | `'Accedi'` | Submit button text |
| `styleCardForm` | `string` | — | Classes added to the card |
| `styleContainerLogo` | `string` | — | Classes added to the logo container |
| `styleLogo` | `string` | — | Classes added to the logo |
| `overrideStyle` | `object` | `{}` | Per-slot class strings that replace the defaults |
| `customVersion` | `string` | `null` | Version shown in place of the app version |

The logo goes to the page's `Logo` prop. `Login` and `SmartLogin` must be mounted inside `LoginFormProvider`.

---

### RouteProvider / useRoutesInjection

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/contexts/RouteProvider.md)

Registers public and private routes to be rendered by `PackageRoutes`.

```jsx
import { RouteProvider } from 'thecore-auth';

const privateRoutes = [
  { path: '/profile', element: <ProfilePage /> },
  { path: '/settings', element: <SettingsPage /> }
];

const publicRoutes = [
  { path: '/about', element: <AboutPage /> }
];

<RouteProvider privateRoutes={privateRoutes} publicRoutes={publicRoutes}>
  <PackageRoutes firstPrivateElement={<Dashboard />} />
</RouteProvider>
```

---

## Components

### PackageRoutes

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/routing/PackageRoutes.md)

The main routing component. Renders public routes, the login page, and wraps private routes with authentication guards.

```jsx
<PackageRoutes
  firstPrivateElement={<Dashboard />}
  globalLayout={MyLayout}
  headerComponent={MyHeader}
  footerComponent={MyFooter}
  showHeaderOnLogin={false}
  showFooterOnLogin={false}
  headerExcludedRoutes={['/settings']}
  footerExcludedRoutes={[]}
/>
```

| Prop | Type | Description |
|------|------|-------------|
| `firstPrivateElement` | `ReactNode` | Component for the first private route |
| `globalLayout` | `ReactNode` | Custom layout wrapper component |
| `headerComponent` | `ReactNode` | Header component |
| `footerComponent` | `ReactNode` | Footer component |
| `showHeaderOnLogin` | `boolean` | Show header on the login page |
| `showFooterOnLogin` | `boolean` | Show footer on the login page |
| `headerExcludedRoutes` | `string[]` | Paths where the header is hidden |
| `footerExcludedRoutes` | `string[]` | Paths where the footer is hidden |
| `privateProvider` | `ReactNode` | Extra provider wrapping private routes |
| `customProvider` | `ReactNode` | Extra provider wrapping all routes |
| `promptComponent` | `ReactNode` | Navigation prompt component |

---

### Login

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/pages/Login.md)

Pre-built login page. Automatically used by `PackageRoutes` at the `/` path.

---

### SmartLogin

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/pages/SmartLogin.md)

PWA-ready login page with advanced features. Drop-in replacement for `Login` with full
customization, accessibility improvements, and better mobile support.

```jsx
import { SmartLogin } from 'thecore-auth';

<SmartLogin
  Logo={MyLogo}
  backgroundSrc="/images/bg.jpg"
  overlayOpacity={0.5}
  overlayColor="#f1f1f1"
  cardVariant="glass"
  cardPosition="center"
  logoPosition="left"
  showPasswordToggle={true}
  animateEntrance={true}
/>
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `Logo` | `ComponentType` | — | SVG logo component |
| `backgroundSrc` | `string` | `undefined` | Custom background image URL |
| `overlayOpacity` | `number` | `0.5` | Background overlay opacity (0.0–1.0) |
| `overlayColor` | `string` | `'#f1f1f1'` | Background overlay base color |
| `cardVariant` | `'solid' \| 'glass' \| 'minimal'` | `'solid'` | Card style variant |
| `cardPosition` | `'center' \| 'left' \| 'right'` | `'center'` | Horizontal card position |
| `logoPosition` | `'left' \| 'top'` | `'left'` | Logo position on desktop |
| `showPasswordToggle` | `boolean` | `true` | Show password visibility toggle |
| `animateEntrance` | `boolean` | `true` | Animate card on mount |

All `overrideStyle` values from `LoginFormProvider` continue to work with `SmartLogin`.

---

### LoginForm

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/LoginForm.md)

Login form UI built on top of `LoginFormProvider`. Can be used standalone inside a custom layout.

```jsx
import { LoginForm } from 'thecore-auth';

<LoginForm />
```

---

### DefaultLayout

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/layouts/DefaultLayout.md)

Layout wrapper that renders `Loading`, `Alert`, `Modal`, and an optional toast layer alongside the page content. The toast layer mounts once the toast library has loaded on demand: at startup when `sileoToastEnabled` is `true`, otherwise with the first toast raised through `useToast`.

```jsx
import { DefaultLayout } from 'thecore-auth';

<DefaultLayout
  headerComponent={<MyHeader />}
  footerComponent={<MyFooter />}
  isMain={true}
/>
```

#### Using your own routes

`PackageRoutes` wraps every route in `DefaultLayout`, and `DefaultLayout` is the only component that draws the alerts, the loading overlay, the modal and the mobile toasts. If your app declares its own routes instead of mounting `PackageRoutes`, `activeAlert` still updates the alert state, but nothing appears on screen: this includes the alerts thecore-auth shows on its own (401, session expired, axios errors).

**Recommended:** use `DefaultLayout` as a layout route around your routes. It renders the page through `<Outlet />` and brings all four pieces:

```jsx
import { Routes, Route, DefaultLayout } from 'thecore-auth';

<Routes>
  <Route element={<DefaultLayout headerComponent={<MyHeader />} />}>
    <Route path="/" element={<MyLogin />} />
    <Route path="/packages" element={<Packages />} />
  </Route>
</Routes>
```

It needs the router and `ConfigProvider`, `LoadingProvider`, `AlertProvider` and `ModalProvider` above it, as in the [Quick Start](#srcmainjsx).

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

Only `Alert` and `Loading` are exported: the modal opened with `useModal()` and the Sileo toasts that replace the alert on mobile and tablet (`sileoToastEnabled: true`) are drawn only by `DefaultLayout`. If you need them, use the recommended setup.

---

### AppHeader / Header

[→ AppHeader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/AppHeader.md) | [Header](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/SpotRfidHeader.md)

Top bar with your logo, the page title and optional logout and back buttons, driven by props.

```jsx
import { AppHeader } from 'thecore-auth';
import CompanyLogo from './assets/company-logo.svg?react';

<AppHeader
  Logo={CompanyLogo}          // or logo="/assets/company-logo.png"; no logo by default
  title="Warehouse"           // default: the current route's title in configRoutes, then firstPrivateTitle
  showLogout
  showBack
  logoutMessage="You signed out"
  logoutLabel="Sign out"
  backLabel="Back"
/>
```

In a backend token session (autologin, no credential login) the logout button never appears, whatever `showLogout` says. The header is hidden while the app is loading.

**`Header` is deprecated**: use `AppHeader`. `Header` keeps the MyTrack logo and rules, logs one console warning per page load and is removed in 1.0.0.

---

### Input / InputLabel

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/Input.md) | [InputLabel](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/InputLabel.md)

Basic form input and label components.

```jsx
import { Input, InputLabel } from 'thecore-auth';

<InputLabel label="Name" labelId="name" />
<Input
  inputId="name"
  inputType="text"
  inputValue={name}
  inputChange={(e) => setName(e.target.value)}
  inputPlaceholder="Enter your name"
/>
```

---

### InputDate / InputStartEndDate

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/InputDate.md) | [InputStartEndDate](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/InputStartEndDate.md)

Date picker and date range picker components.

```jsx
import { InputDate, InputStartEndDate } from 'thecore-auth';

// Single date
<InputDate
  id="date"
  name="date"
  value={date}
  onChange={(e) => setDate(e.target.value)}
  title="Select date"
/>

// Date range
<InputStartEndDate
  startId="start"
  endId="end"
  startValue={startDate}
  endValue={endDate}
  onChange={handleChange}
  startTitle="From"
  endTitle="To"
/>
```

---

### FileDropzone

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/FileDropzone.md)

Drag-and-drop file upload area.

```jsx
import { FileDropzone } from 'thecore-auth';

<FileDropzone
  id="upload"
  onFilesSelect={(files) => console.log(files)}
/>
```

---

### SwitchRadio

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/SwitchRadio.md)

A toggle switch (controlled or uncontrolled).

```jsx
import { SwitchRadio } from 'thecore-auth';

<SwitchRadio value={active} onChange={(val) => setActive(val)} aria-label="Notifications" />
```

---

### RangeCard

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/RangeCard.md)

A card with a title, a range slider showing its value above the thumb, and a save button (controlled).

```jsx
import { RangeCard } from 'thecore-auth';

<RangeCard
  title="Brightness"
  min={0}
  max={100}
  step={5}
  value={brightness}
  onChange={setBrightness}
  onSave={(value) => saveBrightness(value)}
  saveLabel="Save"
  show
/>
```

---

### SingleSelect / MultiSelect

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/SingleSelect.md) | [MultiSelect](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/MultiSelect.md)

Dropdown select components.

```jsx
import { SingleSelect, MultiSelect } from 'thecore-auth';

// Single
<SingleSelect
  options={[{ label: 'Italy', value: 'IT' }, { label: 'France', value: 'FR' }]}
  value={selected}
  onChange={setSelected}
/>

// Multi
<MultiSelect
  label="Countries"
  items={countries}
  value={selectedCountries}
  displayKey="label"
  valueKey="value"
  idKey="id"
  updateFilter={setSelectedCountries}
/>
```

---

### Loading / LoadingComponent / Loader / LogoLoader

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/Loading.md) | [LoadingComponent](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/LoadingComponent.md) | [Loader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/Loader.md) | [LogoLoader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/LogoLoader.md)

Loading state components.

```jsx
import { Loader } from 'thecore-auth';

<Loader
  Logo={MyLogo}
  spinnerColor="#3b82f6"
  containerSize="100vh"
/>
```

---

### ConfigFileReaderAllBrowser / ConfigFileReader

[→ ConfigFileReaderAllBrowser](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/ConfigFileReaderAllBrowser.md) | [ConfigFileReader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/ConfigFileReader.md)

Asks the user for a `config.json` file, for example the [device config](#configprovider--useconfig). `title`, `iosHint` and `buttonLabel` replace the default Italian texts, so the component works in any language.

```jsx
import { ConfigFileReaderAllBrowser, useConfig } from 'thecore-auth';

const { saveDeviceConfig } = useConfig();

<ConfigFileReaderAllBrowser
  handleFileChange={(event) => saveDeviceConfig(event.target.files[0])}
  title={<>Select the device <strong>config.json</strong></>}
  iosHint="On iPhone/iPad, save the file in the Files app first."
  buttonLabel="Choose file"
/>
```

**`ConfigFileReader` is deprecated**: use `ConfigFileReaderAllBrowser`. It logs one console warning per page load and is removed in 1.0.0.

---

### Alert

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/components/Alert.md)

Notification banner controlled by `AlertProvider`. `DefaultLayout` renders it when `activeAlert` is called; with your own routes, see [Using your own routes](#using-your-own-routes).

---

### AuthPage / AuthAdmin

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/middlewares/AuthPage.md) | [AuthAdmin](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/middlewares/AuthAdmin.md)

Route guards for authentication and admin roles.

```jsx
import { AuthPage, AuthAdmin } from 'thecore-auth';

// In your routes:
{ path: '/dashboard', element: <AuthPage><Dashboard /></AuthPage> }
{ path: '/admin', element: <AuthAdmin><AdminPanel /></AuthAdmin> }
```

---

## Hooks

### useStorage

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useStorage.md)

State synchronized with `localStorage`.

```jsx
import { useStorage } from 'thecore-auth';

const [theme, setTheme, removeTheme] = useStorage('light', 'app-theme');
```

| Parameter | Type | Description |
|-----------|------|-------------|
| `initialValue` | `any` | Default value if key is not in storage |
| `itemKey` | `string` | localStorage key |

Returns `[state, setState, remove]`.

---

### useAuthStorage

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useAuthStorage.md)

Manages `accessToken` and `user` in localStorage. Every caller shares the same copy: a login, renewal, logout or 401 reaches all mounted components at once.

```jsx
import { useAuthStorage } from 'thecore-auth';

const { token, user, setToken, setUser, storageLogout } = useAuthStorage();
```

---

### useIndexedDB

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useIndexedDB.md)

Full CRUD operations on an IndexedDB object store.

```jsx
import { useIndexedDB } from 'thecore-auth';

const db = useIndexedDB('myDatabase', 'myStore');

await db.set({ id: 1, name: 'Item' });
const item = await db.get(1);
await db.remove(1);
```

| Method | Description |
|--------|-------------|
| `get(key)` | Read a record by key |
| `getAll()` | Read all records |
| `set(data)` | Write a record |
| `setWithAutoId(data)` | Write with auto-generated ID |
| `remove(id)` | Delete a record by ID |
| `clear()` | Delete all records |
| `isReady` | `boolean` — DB is ready to use |

---

### useForm

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useForm.md)

Form state management with file upload support.

```jsx
import { useForm } from 'thecore-auth';

const { values, handleChange, files, addFiles, resetForm } = useForm({
  name: '',
  email: ''
});

<input
  value={values.name}
  onChange={(e) => handleChange('name', e.target.value)}
/>
```

| Returned value | Type | Description |
|----------------|------|-------------|
| `values` | `object` | Current form values |
| `handleChange(field, value)` | `function` | Update a field value |
| `files` | `object` | File inputs by field name |
| `previews` | `object` | Preview URLs for image files |
| `addFiles(field, fileList)` | `function` | Append files to a field |
| `replaceFiles(field, fileList)` | `function` | Replace files in a field |
| `removeFile(field, index)` | `function` | Remove a file by index |
| `setValues` | `function` | Override the entire form state |
| `resetForm()` | `function` | Reset to initial values |

---

### useDevice

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useDevice.md)

Detect the user's device type, OS, and browser.

```jsx
import { useDevice } from 'thecore-auth';

const { isMobile, isDesktop, os, browser } = useDevice();
```

| Returned value | Type | Description |
|----------------|------|-------------|
| `type` | `string` | `'mobile'`, `'tablet'`, or `'desktop'`, or the parser's other device type (`'smarttv'`, `'console'`, `'wearable'`, `'xr'`, `'embedded'`) |
| `os` | `string` | Operating system name |
| `browser` | `string` | Browser name |
| `vendor` | `string` | Device manufacturer |
| `model` | `string` | Device model |
| `isMobile` | `boolean` | — |
| `isTablet` | `boolean` | — |
| `isDesktop` | `boolean` | `true` when neither mobile nor tablet (smart TVs, consoles, etc. included) |
| `isIPhone` | `boolean` | — |
| `isIPad` | `boolean` | — |
| `isAndroid` | `boolean` | — |

---

### useEnvironmentInfo

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useEnvironmentInfo.md)

Reads browser/device signals that do not require a permission prompt (hardware, locale, connectivity, media-query preferences, storage estimate). Every read is logged to the console only when `environmentInfoLog` is `true` in `config.json`; if the key is missing or `false`, the hook still works normally and simply stays silent.

```jsx
import { useEnvironmentInfo } from 'thecore-auth';

const { hardwareConcurrency, language, isOnline, connection, capabilities } = useEnvironmentInfo();
```

| Returned value | Type | Description |
|----------------|------|-------------|
| `hardwareConcurrency`, `deviceMemory`, `maxTouchPoints`, `cookieEnabled`, `screen`, `userAgentData` | — | Static values, computed once |
| `capabilities` | `object` | Presence flags: `bluetooth`, `usb`, `serial`, `hid`, `wakeLock`, `share`, `clipboard`, `serviceWorker`, `gpu`, `gamepads`, `geolocation`, `permissions`, `xr` |
| `language`, `languages`, `timeZone`, `locale` | — | Re-read on `languagechange` |
| `devicePixelRatio` | `number` | Re-read on `resize` |
| `orientation` | `object` | Re-read on `screen.orientation` `change` |
| `isOnline` | `boolean` | Re-read on `online`/`offline` |
| `connection` | `object \| undefined` | `navigator.connection` snapshot, re-read on its `change` event |
| `prefersColorSchemeDark`, `prefersReducedMotion`, `prefersContrastMore`, `forcedColorsActive`, `prefersReducedData`, `isStandalonePwa` | `boolean` | Media-query preferences, each independently reactive |
| `storageUsage`, `storageQuota`, `refreshStorageEstimate` | — | `navigator.storage.estimate()`, read once at mount; call `refreshStorageEstimate()` to re-read |

---

### useOrientation

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useOrientation.md)

Detect portrait or landscape orientation.

```jsx
import { useOrientation } from 'thecore-auth';

const orientation = useOrientation(); // 'portrait' | 'landscape'
```

---

### useViewportHeight

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useViewportHeight.md)

Reads the actual viewport height and exposes it as a CSS variable `--vh`.

```jsx
import { useViewportHeight } from 'thecore-auth';

const { height, vh } = useViewportHeight({ getValues: true });
```

---

### useSafeArea

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useSafeArea.md)

Adds the `with-safe-area` class to `<body>` when on devices with a notch or safe area insets (iPhone X+, etc.).

```jsx
import { useSafeArea } from 'thecore-auth';

useSafeArea(['/login']); // exclude these paths
```

---

### useClickOutside

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useClickOutside.md)

Fire a callback when the user clicks outside a referenced element.

```jsx
import { useClickOutside } from 'thecore-auth';
import { useRef } from 'react';

const ref = useRef();
useClickOutside(ref, () => setOpen(false));

<div ref={ref}>...</div>
```

---

### UsePageTitle

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/UsePageTitle.md)

Update `document.title` automatically based on the current route.

```jsx
import { UsePageTitle } from 'thecore-auth';

// Inside your layout component:
UsePageTitle(routes, 'My App');
```

---

### useToast

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/hooks/useToast.md)

Mobile-optimized toast notifications via the Sileo library.

```jsx
import { useToast } from 'thecore-auth';

const toast = useToast();

toast.success('Saved!', 'Your changes have been saved.');
toast.error('Error', 'Something went wrong.');
toast.info('Notice', 'Please review the form.');
toast.warning('Warning', 'This action cannot be undone.');

// Promise toast
toast.promise(fetchData(), {
  loading: 'Loading...',
  success: 'Done!',
  error: 'Failed'
});
```

Toasts are loaded on demand: the Sileo library is downloaded in a chunk of its own with the first toast (or at startup when `sileoToastEnabled` is `true`), so it is not part of your app's initial JavaScript. If your app is a PWA, make sure your service worker precaches that chunk like any other (`vite-plugin-pwa` does by default). If the chunk cannot be loaded, the toast is dropped with one `console.warn` and the next toast tries again; `promise` still settles with the original outcome.

---

## Utility Functions

### Date Utilities

[→ Full reference](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/utils/dateUtils.md) | [fetchAxiosConfig](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/utils/fetchAxiosConfig.md)

```jsx
import {
  toDatetimeLocalValue,
  setTime,
  subtractDays,
  parseUtcToLocal,
  toDateValue
} from 'thecore-auth';

toDatetimeLocalValue(new Date());        // "2025-01-15T14:30"
toDateValue(new Date());                  // "2025-01-15"
setTime(new Date(), 9, 0, 0);            // Date at 09:00:00
subtractDays(new Date(), 7);              // 7 days ago
parseUtcToLocal('2025-01-15T12:00:00Z'); // Date reading 12:00 local (UTC clock time)
```

---

## Shared and internal dependencies

thecore-auth splits its dependencies in two kinds ([ADR 0004](docs/en/adr/0004-shared-dependencies-are-peer-dependencies.md)):

- **Shared**: the host app and thecore-auth must use a **single copy**, because the package carries a React context or state that has to be unique. Shared dependencies are `peerDependencies`. npm ≥ 7 installs them automatically, and a host app on a different major fails at `npm install` (ERESOLVE) instead of at runtime.
- **Internal**: thecore-auth uses them for its own work. A second copy only costs weight. They are regular `dependencies`.

| Dependency | Kind | Re-exported by thecore-auth | What the host app does |
|---|---|---|---|
| `react`, `react-dom` | Shared (peer, `^19`) | `ReactDOM` (default export of `react-dom`) | Declares them, as every React app does |
| `react-router-dom` | Shared (peer, `^7.1.3`) | **The whole API** (`BrowserRouter`, `Navigate`, `useSearchParams`, …) | Imports the router from `thecore-auth`; does **not** add `react-router-dom` to its `package.json` |
| `axios` | Internal | `axios` | Uses the re-export, or `fetchAxiosConfig` for the configured instance |
| `react-icons` | Internal | No | If it uses icons, declares `react-icons` `^5` itself; npm installs one copy |
| `jwt-decode` | Internal | No | Nothing |
| `sileo`, `ua-parser-js` | Internal (optional peers from 1.0.0) | No | Nothing until 1.0.0: see [Upgrading to 1.0.0](#upgrading-to-100) |
| `@tailwindcss/vite` | Internal (build plugin, unused at runtime) | No | Nothing |

Import the router from the package, so the app and thecore-auth share one Router context:

```jsx
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useSearchParams
} from 'thecore-auth';
```

Every export of `react-router-dom` is available from `thecore-auth`. A second `react-router-dom` in the host app means two Router contexts: a `useNavigate` from one copy does not see the `<BrowserRouter>` of the other, and the app fails with "useNavigate() may be used only in the context of a <Router>".

**Migrating an app that declares `react-router-dom`:** remove it from the app's `package.json`, replace `from 'react-router-dom'` with `from 'thecore-auth'`, and run `npm install`. An app on another router major gets an ERESOLVE error at install time until it moves to v7.

### For AI agents in host apps

Paste this block into the host app's `AGENTS.md` / `CLAUDE.md`:

```markdown
## thecore-auth dependencies
- Import every React Router symbol (`BrowserRouter`, `Routes`, `Navigate`, `useNavigate`,
  `useSearchParams`, …) from `thecore-auth`, never from `react-router-dom`.
- Do not add `react-router-dom` to this app's package.json: thecore-auth declares it as a peer
  dependency and npm installs the one copy both use. Two copies mean two Router contexts.
- `react` and `react-dom` stay declared by the app (`^19`).
- `react-icons`: if the app uses icons, declare `react-icons` `^5` (same major as thecore-auth).
- `axios`: use the `axios` re-export or `fetchAxiosConfig` from `thecore-auth`.
```

---

## Upgrading to 1.0.0

1.0.0 is the first version that follows semver ([ADR 0009](docs/en/adr/0009-public-api-and-semver-contract.md)): after it, a minor or a patch never breaks your host app. It also brings the breaking changes below, announced now so you can prepare on the 0.0.x line. Each item says what to do; every step can be taken today.

| What changes in 1.0.0 | What your host app does |
|---|---|
| **`tokenLog` is removed** from `config.json`. Deprecated since 0.0.231, it already has no effect. | Delete the key from `config.json`. Possible today. |
| **A missing `trustedOrigins` means `[]`**: the current credential (session token or backend token) goes only to the origin of `baseUri` ([ADR 0012](docs/en/adr/0012-trusted-origins.md)). | Add `trustedOrigins` to `config.json`, listing every other backend you call with an instance from `createAxiosInstances` or `fetchAxiosConfig` (`[]` if none). Possible today, and it already restricts the token. |
| **`fetchAxiosConfig` requires the config** ([ADR 0014](docs/en/adr/0014-axios-reads-the-effective-config.md)): it no longer reads `/config.json`, and a call without `config` logs an error and returns `undefined`. Deprecated since 0.0.238, such a call logs one console warning per page load. `createAxiosInstances` does not change. | If you call `fetchAxiosConfig` directly, pass `{ config: useConfig() }` as its fifth argument. Outside React, load the config yourself and pass the whole object. Possible today, and the instance then also follows the device config. |
| **`sileo` and `ua-parser-js` become optional peer dependencies** ([ADR 0013](docs/en/adr/0013-toast-library-loaded-on-demand.md)): npm no longer installs them with thecore-auth. | If you use toasts (`sileoToastEnabled: true`, or `useToast`), add `sileo` to your `package.json`. If you use `useDevice`, or toasts without `customDeviceType`, add `ua-parser-js`. Otherwise do nothing: they leave your runtime dependencies and your SBOM. |
| **`ConfigFileReader` is removed** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Deprecated since 0.0.238, it logs one console warning per page load. | Render [`ConfigFileReaderAllBrowser`](docs/en/components/ConfigFileReaderAllBrowser.md) instead: it opens the browser file picker itself and passes the `change` event to `handleFileChange`, so read the file from `event.target.files[0]`. Possible today. |
| **`Header` is removed** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Deprecated since 0.0.238, it logs one console warning per page load. | Render [`AppHeader`](docs/en/components/AppHeader.md) with your own logo. To keep the `Header` rules, pass `showLogout` on `home/:id` and `showBack` elsewhere. Possible today. |
| **`showHeaderButton` leaves `config.json`** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Deprecated since 0.0.238, it logs one console warning per page load when present in the effective config. | If your app still needs the setting, read it with your own config handling and pass it to `AppHeader` as `showBack`; then delete the key. Possible today. |
| **`CardInputRange` is removed** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Deprecated since 0.0.238, it logs one console warning per page load. | Use [`RangeCard`](docs/en/components/RangeCard.md): `minReadingPower` → `min`, `maxReadingPower` → `max`, `stepRangePower` → `step`, `rangeValue` → `value`, `setRangeValue` → `onChange`, `handleClick` → `onSave`, and pass `title="Configurazione Potenza"`. Possible today. |
| **`CardInputTag` is removed** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Deprecated since 0.0.238, it logs one console warning per page load. thecore-auth has no replacement. | Copy [`CardInputTag`](docs/en/components/CardInputTag.md) into your app together with `InputGroup`, which it renders (for SPOT RFID, into `@dev/spot-rfid`), and import it from there. Possible today. |
| **`InputGroup` is removed** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Deprecated since 0.0.238, it logs one console warning per page load. thecore-auth has no replacement. | Copy [`InputGroup`](docs/en/components/InputGroup.md) into your app (for SPOT RFID, into `@dev/spot-rfid`) and import it from there. Possible today. |
| **The `--color-spot-rfid-input-border`, `--shadow-spot-rfid-input` and `--shadow-spot-rfid-error` CSS variables are removed** with `InputGroup`, their only user. Deprecated since 0.0.238 in the documentation only: no warning can detect an override in your CSS. | If you override them, define them with the same names next to your copy of `InputGroup`, so your overrides keep working. Otherwise do nothing. |
| **`backendToken` and autologin do not change.** | Nothing. They are deprecated in a later 1.x minor, once the secure login methods that replace them are released: that minor names the replacement and logs a warning, and only a later major removes them. |

**If you cannot upgrade**: the last 0.0.x version starts the 0.0.x maintenance line, which receives security and critical bug fixes for up to five years (see [`SECURITY.md`](SECURITY.md) for the exact period). Stay on the latest 0.0.x patch.

---

## Release evidence

Every version published to npm has a GitHub Release `vX.Y.Z` carrying its **release evidence**
([ADR 0008](docs/en/adr/0008-release-evidence.md)), seven files all produced by the run that published it:

| Asset | Content |
|---|---|
| `thecore-auth-X.Y.Z.cdx.json` | Runtime SBOM (CycloneDX) of the `dependencies` |
| `thecore-auth-X.Y.Z.cdx.json.sha256` | Its checksum, in `sha256sum` format |
| `thecore-auth-X.Y.Z-junit.xml` | Test report (JUnit XML) |
| `thecore-auth-X.Y.Z-coverage-summary.json` | Coverage summary (istanbul `json-summary`) |
| `thecore-auth-X.Y.Z.vex.cdx.json` | VEX statements (CycloneDX) for advisories that do not affect thecore-auth |
| `thecore-auth-X.Y.Z-audit.json` | Audit report (JSON): every advisory on a runtime dependency, whether a VEX statement covers it, and the statements applied |
| `thecore-auth-X.Y.Z-licences.json` | Licence report (JSON): version, licence, verdict and reason for every runtime dependency |

Before anything reaches npm, the publish run verifies the SBOM (present, matching its `.sha256`, CycloneDX,
about this package and version), audits the runtime dependencies for advisories of every severity
([ADR 0011](docs/en/adr/0011-audit-every-severity-with-vex.md)), checks their licences, and runs lint and the tests with the 100% coverage thresholds. A red check
stops the run: nothing reaches npm. The SBOM in the Release is the same file those checks judged.

The run then stores the seven files in a **draft** Release and uploads the version to npm as a
**staged version**, which nobody can install until the maintainer approves it with 2FA
([ADR 0017](docs/en/adr/0017-trusted-staged-publishing.md)). After the approval, the run checks that
npm serves the same tarball it staged and makes the Release public. The workflow holds no npm token:
npm recognises it by its GitHub identity (trusted publishing). A failed upload stops the run before
the staging, so no version is on npm without its evidence stored.

An advisory passes the audit only when `vex.cdx.json`, at the repository root, holds a statement
for it: the advisory id (`GHSA-…`), the package as an npm purl in `affects`, `analysis.state`
(`not_affected` or `false_positive` clear it), `analysis.justification`, `analysis.detail`, and the
property `thecore:expires` (`YYYY-MM-DD`). An expired or incomplete statement fails the audit. The
Release carries the VEX file the publish run read, so a host app can use its statements in its own
vulnerability handling.

To verify a downloaded SBOM, keep both files in the same folder and run:

```bash
sha256sum -c thecore-auth-X.Y.Z.cdx.json.sha256
# thecore-auth-X.Y.Z.cdx.json: OK
```

The npm tarball also carries provenance: `npm audit signatures` in the host app checks that it was
built by this repository's publish workflow.

Re-running the workflow is safe: it acts on what it finds.

| Version on npm | Release `vX.Y.Z` | What the run does |
|---|---|---|
| no | none | Creates the draft, stages the version, waits up to 30 minutes for the approval, makes the Release public |
| no | draft, not marked as staged | Deletes the draft and creates it again, then as above |
| no | draft marked as staged | Nothing, and the run ends green: the version waits for approval |
| no | public | Fails: that Release cannot hold the evidence of this run |
| yes | complete draft (seven assets uploaded) | Makes that draft public, without touching its assets; fails if it is marked with a different integrity |
| yes | incomplete draft | Fails and lists what is missing |
| yes | public | Nothing, and the run ends green |
| yes | none | Creates the Release with the evidence of this run, on the commit that published the version |

The workflow deletes only drafts not marked as staged, never a public Release or a tag. Runs wait for each other, and a
run stops if npm or GitHub does not answer.

Earlier Releases are left as they were: `v0.0.227` to `v0.0.229` carry only `sbom.cdx.json`,
and those up to `v0.0.238` have no audit or licence report.

---

## Security

- **Report a vulnerability** privately, as described in [`SECURITY.md`](SECURITY.md): GitHub private
  vulnerability reporting, or email. Do not open a public issue. `SECURITY.md` also states the
  supported versions and the support period.
- **[Vulnerability handling](docs/en/security/vulnerability-handling.md)**: how a report is
  triaged, fixed and disclosed, how downstream products are notified, and the Cyber Resilience Act
  Art. 14 path.
- **[Threat model](docs/en/security/threat-model.md)**: the risks thecore-auth accepts (session
  token in `localStorage`, public `backendToken`) and mitigates (no tokens in the console, trusted
  origins, supply chain), and what each one asks of your host app and backend. Read it before going
  to production: in short, serve a strict Content Security Policy, never render unsanitised HTML,
  add `trustedOrigins` to `config.json`, and use `backendToken` only with `autoLogin`.

---

## CSS Customization

Override the package's design tokens in your own CSS file:

```css
:root {
  /* Brand colors */
  --color-primary: #3b82f6;
  --color-primary-hover: #2563eb;
  --color-primary-text: #ffffff;

  /* Alert colors */
  --color-danger: #ef4444;
  --color-success: #22c55e;
  --color-warning: #f59e0b;
  --color-info: #3b82f6;

  /* Login form sizing */
  --height-card-form: auto;
  --width-card-form: 400px;
  --max-width-card-form: 90vw;
  --padding-input: 0.75rem 1rem;
  --input-radius: 0.5rem;

  /* Buttons */
  --padding-primary-button: 0.75rem 1.5rem;
  --radius-primary-button: 0.5rem;
}
```

---

## Deploy setup (`setup-deploy`)

`npx setup-deploy`, run in the host app root, creates the `installations/` folder (Docker files,
`abslabs_dev/docker_host`, `abslabs_dev/docker.env`) and copies the package's GitLab CI template to
`.gitlab-ci.yml`. Re-running it brings an existing `.gitlab-ci.yml` up to date with the template.

The template runs three jobs on the `release/3` branch, when `package.json` changes:

| Job | Image | What it does |
|-----|-------|--------------|
| `bundle` | `$NODE_IMAGE` (`node:26-alpine`) | Writes `.npmrc`, runs `npm ci` and the production build, passes `dist/` on as an artifact. |
| `build` | `docker:28.0.4` | Builds the nginx image (`installations/Dockerfile`, `nginx:1.30-alpine`) from `dist/` and pushes it to the registry. |
| `deploy` | `docker:28.0.4` | Starts the image on every deploy host. |

`npm ci` installs exactly the versions in `package-lock.json`, so the host app must commit its
lockfile; the template no longer deletes it. The Node version is the `NODE_IMAGE` variable at the top of the
template.

The `deploy` job connects over SSH to every host listed in an `installations/*/docker_host` file. It
reads these GitLab CI/CD variables:

| Variable | Required | Content |
|----------|----------|---------|
| `SSH_PRIVATE_KEY` | yes | Private key the runner uses to log in to the deploy hosts. |
| `SSH_KNOWN_HOSTS` | no (recommended) | `known_hosts` lines of the deploy hosts. |

With `SSH_KNOWN_HOSTS` set, the job checks each deploy host's SSH key against it
(`StrictHostKeyChecking yes`): a host whose key does not match fails the job before any file or
secret is sent. Without it (missing or empty) the job accepts any host key, as earlier versions of
the template did, and logs a warning.

To fill it, run from a trusted network, once per deploy host, and paste the combined output as the
variable's value (type *Variable*; it need not be masked, since host keys are public):

```bash
ssh-keyscan -p <port> <host>
```

When a deploy host's key changes, update the variable.

---

## Complete React App Example

Below is a minimal but complete example of a React application using `thecore-auth`.

### File structure

```
my-app/
├── public/
│   └── config.json
├── src/
│   ├── pages/
│   │   ├── Dashboard.jsx
│   │   └── Profile.jsx
│   ├── components/
│   │   └── Header.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
└── package.json
```

### `public/config.json`

```json
{
  "baseUri": "https://api.example.com",
  "authenticatedEndpoint": "/auth/login",
  "usersEndpoint": "/auth/me",
  "heartbeatEndpoint": "/auth/refresh",
  "firstPrivatePath": "/dashboard",
  "firstPrivateTitle": "Dashboard",
  "defaultTitle": "My App",
  "infiniteSession": false,
  "timeDeducted": 60000,
  "renewTokenFromResponse": false,
  "alertTimeout": 4000,
  "axiosErrors": {
    "unauthorized": "Your session has expired.",
    "notFound": "Page not found.",
    "defaultMessage": "An error occurred."
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "backendToken": "",
  "isDebug": false,
  "environmentInfoLog": false,
  "isDevelopment": false,
  "hasSessionKey": false,
  "appKey": "myapp",
  "useCustomLoginTimeout": false,
  "customLoginTimeout": 10000,
  "stopLoaderOnFinish": true,
  "timerInfiniteSession": "",
  "customDeviceType": "",
  "sileoToastEnabled": false,
  "sileoToastConfig": {
    "position": "bottom-center",
    "options": {
      "fill": "#000000",
      "duration": 2000,
      "styles": {
        "title": "text-white font-semibold",
        "description": "text-white/75",
        "badge": "bg-white/20"
      }
    }
  },
  "pwa": {
    "enabled": false,
    "promptOnLoad": false,
    "customPrompt": false
  },
  "routes": [
    { "path": "/dashboard", "title": "Dashboard" },
    { "path": "/profile", "title": "Profile" }
  ],
  "configRoutes": []
}
```

### `src/index.css`

```css
@import url('../node_modules/thecore-auth/dist/thecore-auth.css');

:root {
  --color-primary: #6366f1;
  --color-primary-hover: #4f46e5;
  --color-primary-text: #ffffff;
}
```

### `src/main.jsx`

```jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'thecore-auth';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
```

### `src/App.jsx`

```jsx
import {
  PackageRoutes,
  ConfigProvider,
  AuthProvider,
  LoadingProvider,
  AlertProvider,
  LoginFormProvider,
  ModalProvider,
  RouteProvider
} from 'thecore-auth';

import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import Header from './components/Header';

const privateRoutes = [
  { path: '/profile', element: <Profile /> }
];

export default function App() {
  return (
    <ConfigProvider>
      <LoadingProvider>
        <AlertProvider>
          <AuthProvider>
            <LoginFormProvider
              title="Welcome back"
              label="Email address"
              buttonText="Sign in"
            >
              <ModalProvider>
                <RouteProvider privateRoutes={privateRoutes} publicRoutes={[]}>
                  <PackageRoutes
                    firstPrivateElement={<Dashboard />}
                    headerComponent={<Header />}
                    showHeaderOnLogin={false}
                  />
                </RouteProvider>
              </ModalProvider>
            </LoginFormProvider>
          </AuthProvider>
        </AlertProvider>
      </LoadingProvider>
    </ConfigProvider>
  );
}
```

### `src/components/Header.jsx`

```jsx
import { useAuth, useNavigate, Link } from 'thecore-auth';

export default function Header() {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between' }}>
      <Link to="/dashboard">My App</Link>
      {isAuthenticated && (
        <nav style={{ display: 'flex', gap: '1rem' }}>
          <Link to="/profile">Profile</Link>
          <button onClick={handleLogout}>Logout</button>
        </nav>
      )}
    </header>
  );
}
```

### `src/pages/Dashboard.jsx`

```jsx
import { useAuth, useAlert, useLoading, useConfig } from 'thecore-auth';

export default function Dashboard() {
  const { isAuthenticated } = useAuth();
  const { activeAlert } = useAlert();
  const { setIsLoading } = useLoading();
  const { config } = useConfig();

  const handleAction = async () => {
    setIsLoading(true);
    try {
      // simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1500));
      activeAlert('success', 'Action completed successfully!');
    } catch {
      activeAlert('danger', 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <main style={{ padding: '2rem' }}>
      <h1>Dashboard</h1>
      <p>API: {config.baseUri}</p>
      <button onClick={handleAction}>Run action</button>
    </main>
  );
}
```

### `src/pages/Profile.jsx`

```jsx
import { useForm, useAlert, useAuth } from 'thecore-auth';

export default function Profile() {
  const { values, handleChange, resetForm } = useForm({ name: '', bio: '' });
  const { activeAlert } = useAlert();
  const { createAxiosInstances } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const axios = createAxiosInstances();
    try {
      await axios.put('/profile', values);
      activeAlert('success', 'Profile updated!');
    } catch {
      activeAlert('danger', 'Failed to update profile.');
    }
  };

  return (
    <main style={{ padding: '2rem' }}>
      <h1>Profile</h1>
      <form onSubmit={handleSubmit}>
        <div>
          <label>Name</label>
          <input
            value={values.name}
            onChange={(e) => handleChange('name', e.target.value)}
          />
        </div>
        <div>
          <label>Bio</label>
          <textarea
            value={values.bio}
            onChange={(e) => handleChange('bio', e.target.value)}
          />
        </div>
        <button type="submit">Save</button>
        <button type="button" onClick={resetForm}>Reset</button>
      </form>
    </main>
  );
}
```

---

## CSS Variables

All visual aspects of the package are controlled through CSS custom properties.
Override them in your own `:root {}` block after importing the package CSS.

| Language | Link |
|----------|------|
| 🇬🇧 English | [docs/en/css/css-variables.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/css/css-variables.md) |
| 🇮🇹 Italiano | [docs/it/css-variables.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/css-variables.md) |
| 🇪🇸 Español | [docs/es/css-variables.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/css-variables.md) |

Quick reference — most commonly overridden:

```css
:root {
  --color-primary: #6366f1;        /* brand color */
  --color-primary-hover: #4f46e5;  /* brand color on hover */
  --color-primary-text: #ffffff;   /* text on brand-colored elements */
  --height-card-form: 65vh;        /* login card height */
  --form-radius: 1.5rem;           /* login card border radius */
  --input-radius: 0.5rem;          /* input border radius */
  --color-spinner: #6366f1;        /* loading spinner color */
}
```

---

## Modal System

Full API reference, style override guide, and usage examples for the centralized modal system (`useModal`, `openModal`, `closeModal`).

| Language | Link |
|----------|------|
| 🇬🇧 English | [docs/en/modal.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/en/modal.md) |
| 🇮🇹 Italiano | [docs/it/modal.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/modal.md) |
| 🇪🇸 Español | [docs/es/modal.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/modal.md) |

---

## Repository

- GitHub: [https://github.com/SantiGalvan/thecore-auth](https://github.com/SantiGalvan/thecore-auth)
- npm: `npm install thecore-auth`

---

## Dev container

Contributors to this repo (not consumers of the published package) use Odoo Project as the sprint
issue tracker, via the [Odooly](https://pypi.org/project/odooly/) CLI. See
`docs/agents/issue-tracker.md` and `docs/agents/release-tracking.md` for the full workflow this
section's setup enables.

The devcontainer mounts `~/.odooly/odooly.ini` **read-only from the host** — it is never copied
into the container filesystem or committed to the repo, since it holds a personal Odoo API key.
Create it on your host machine (not inside the container) before rebuilding:

```ini
[labs]
server = https://odoo.labs.bancolini.com
database = odoo
username = <your Odoo login>
api_key = <your Odoo API key>
```

Then run **"Dev Containers: Rebuild Container"**. If the file is missing, the container still
builds, but any Odoo-related skill will stop and ask you to create it rather than prompting you
for the key.

### Claude Code state

The devcontainer mounts a named Docker volume (`thecore-auth-claude-config-<id>`) on
`/home/node/.claude`, so Claude Code's user state (installed plugins and marketplaces, login,
memory) survives **"Rebuild Container"**. Matt Pocock's skills plugin (`skills-for-real-engineers`,
from the Anthropic plugin directory) is declared in `.claude/settings.json`, so Claude Code offers to install it the first time you open and trust the
repo. To start from a clean Claude Code state, delete that volume from Docker and rebuild.

### Secret-scanning pre-commit hook

`.githooks/pre-commit` scans the added lines of every commit for known token formats and hard-coded
`password`/`secret`/`token`/`api_key`/`backendToken` values, and blocks the commit with the file,
line, and pattern name. The devcontainer activates it on create; in any other clone run
`git config core.hooksPath .githooks` once. For a confirmed false positive, append
`secret-check: allow` to that line.
