# useAuthStorage

> [Versione italiana](../../it/hooks/useAuthStorage.md) | [Versión española](../../es/hooks/useAuthStorage.md)

## Overview

`useAuthStorage` manages the two authentication values stored in `localStorage` — the access token and the user object — through a unified interface. It is built on top of [`useStorage`](./useStorage.md) and is used internally by `AuthProvider`.

## Import

```js
import { useAuthStorage } from 'thecore-auth';
```

## Parameters

This hook accepts no parameters.

## Return value

| Key | Type | Description |
|-----|------|-------------|
| `token` | `string \| null` | JWT access token read from `localStorage` key `"accessToken"`. |
| `user` | `object \| null` | User object read from `localStorage` key `"user"`. |
| `setToken` | `(value) => void` | Persists a new access token to state and `localStorage`. |
| `setUser` | `(value) => void` | Persists a new user object to state and `localStorage`. |
| `storageLogout` | `() => void` | Removes both `"accessToken"` and `"user"` from `localStorage` and resets state to `null`. |

## Usage

```jsx
import { useAuthStorage } from 'thecore-auth';

function SessionPanel() {
  const { token, user, setToken, setUser, storageLogout } = useAuthStorage();

  const handleLogin = (authResponse) => {
    setToken(authResponse.accessToken);
    setUser(authResponse.user);
  };

  const handleLogout = () => {
    storageLogout(); // clears both token and user from localStorage
  };

  if (!token) {
    return <button onClick={() => handleLogin({ accessToken: 'abc', user: { name: 'Alice' } })}>Log in</button>;
  }

  return (
    <div>
      <p>Logged in as {user?.name}</p>
      <button onClick={handleLogout}>Log out</button>
    </div>
  );
}
```

## Notes

- `token` and `user` are read from `localStorage`, so the session survives page refreshes. A key that is missing reads as `null`, and reading never writes to `localStorage`.
- Every call shares the same stored session: when `AuthProvider` logs in, renews the session token (heartbeat or response token renewal), logs out, or an authenticated request gets a 401, every mounted component using `useAuthStorage` re-renders with the new values. A value set from one component is seen by all the others.
- A stored value that is not valid JSON reads as `null` (no session), with one `console.error` that does not include the value. If `localStorage` refuses a write (quota exceeded, storage blocked), the new value is kept in memory for every caller until a later write succeeds.
- `storageLogout` removes only the `"accessToken"` and `"user"` keys; it does **not** call `localStorage.clear()`, so unrelated keys are preserved.
- Only changes made through `useAuthStorage` or by `AuthProvider` reach mounted components. A value written straight to `localStorage` (or through `useStorage` with the same key) is read on the next render but does not trigger one.
- Changes made in another tab of the same browser (login, renewal, logout, a 401) also reach every mounted component: the hook listens to the browser `storage` event for the `"accessToken"` and `"user"` keys. How `AuthProvider` reacts to them is described in [AuthProvider](../contexts/AuthProvider.md).
- `setToken` and `setUser` accept a value or an updater function (`previous => next`), like `useState`'s setter.
- `setToken`, `setUser` and `storageLogout` keep the same identity across renders, like `useState`'s setter, so they can be listed as effect or `useCallback` dependencies without re-running them.
- Prefer consuming auth state through `useAuth` (the `AuthContext` hook) rather than calling `useAuthStorage` directly — `AuthProvider` already manages these values for you.
