# useToast

> [Versione italiana](../../it/hooks/useToast.md) | [Versión española](../../es/hooks/useToast.md)

## Overview

`useToast` provides a typed interface around the [Sileo](https://github.com/sileo-js/sileo) notification library. It exposes one function per toast variant — `success`, `error`, `info`, `warning`, and `promise` — so that components can display feedback messages without importing Sileo directly.

## Import

```js
import { useToast } from 'thecore-auth';
```

## Parameters

This hook accepts no parameters.

## Return value

| Key | Type | Description |
|-----|------|-------------|
| `success` | `(title: string, description?: string) => void` | Shows a green success toast. |
| `error` | `(title: string, description?: string) => void` | Shows a red error toast. |
| `info` | `(title: string, description?: string) => void` | Shows a blue info toast. |
| `warning` | `(title: string, description?: string) => void` | Shows an orange warning toast. |
| `promise` | `(promise: Promise \| () => Promise, messages: object) => Promise` | Shows a loading toast that transitions to success or error based on the promise outcome. Returns a promise that settles with the original outcome, also when the toast cannot be shown. |

### `promise` messages

| Key | Accepted values |
|-----|-----------------|
| `loading` | A string (the toast title) or a Sileo `{ title, icon }` object. |
| `success` | A string, a Sileo options object (`{ title, description, ... }`), or a function `(data) => string \| object`. |
| `error` | A string, a Sileo options object, or a function `(err) => string \| object`. |

A plain string, also when a function returns one, becomes the toast title (`'Saved'` is the same as `{ title: 'Saved' }`). Other keys of `messages` (`action`, `position`) go to Sileo unchanged.

## Usage

```jsx
import { useToast } from 'thecore-auth';

function SaveButton({ onSave }) {
  const toast = useToast();

  const handleClick = async () => {
    try {
      await toast.promise(
        onSave(),
        {
          loading: 'Saving...',
          success: { title: 'Saved', description: 'Your changes were saved.' },
          error:   { title: 'Error',  description: 'Could not save. Try again.' },
        }
      );
    } catch {
      toast.error('Unexpected error', 'Please contact support.');
    }
  };

  return <button onClick={handleClick}>Save</button>;
}

// Simple feedback example
function DeleteButton({ onDelete }) {
  const { success, error } = useToast();

  const handleDelete = async () => {
    try {
      await onDelete();
      success('Deleted', 'The item was removed successfully.');
    } catch {
      error('Delete failed', 'The item could not be removed.');
    }
  };

  return <button onClick={handleDelete}>Delete</button>;
}
```

## Notes

- **Loaded on demand.** The Sileo library is not part of your app's initial JavaScript: the first toast loads it, in a chunk of its own, and the toast appears once it has loaded. When the installation enables toasts (`sileoToastEnabled: true`), `DefaultLayout` starts the load at startup instead. Your bundler must split dynamic imports (Vite and webpack do).
- **PWA:** the toast chunk is an ordinary chunk of your build. Make sure your service worker precaches it, as it does for every other chunk (`vite-plugin-pwa` does by default), or toasts will not show offline until it is cached.
- **Failed load.** If the chunk cannot be loaded (e.g. a network error), the toast is dropped and one `console.warn` is logged per failed load. The next toast tries to load the chunk again. `promise` still settles with the original outcome.
- Toasts are drawn by `DefaultLayout`, which mounts the toast viewport once the library has loaded. `useToast` only wraps the imperative API — it does not mount the viewport.
- The `promise` method wraps `sileo.promise`: objects and functions follow the Sileo documentation, and `useToast` additionally turns plain strings into `{ title }` (Sileo alone ignores them).
- All returned functions are recreated on every render (no `useCallback`). If you pass them as props or use them in `useEffect` dependencies, memoize at the call site if needed.
