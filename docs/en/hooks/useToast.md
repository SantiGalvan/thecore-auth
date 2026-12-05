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
| `promise` | `(promise: Promise, messages: ToastPromiseMessages) => Promise` | Shows a loading toast that transitions to success or error based on the promise outcome. Returns the promise Sileo returns, which settles with the original outcome. |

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

- Sileo must be configured in the application root (e.g. `<SileoProvider />`) for toasts to render. `useToast` only wraps the imperative API — it does not mount the container.
- The `promise` method wraps `sileo.promise`: objects and functions follow the Sileo documentation, and `useToast` additionally turns plain strings into `{ title }` (Sileo alone ignores them).
- All returned functions are recreated on every render (no `useCallback`). If you pass them as props or use them in `useEffect` dependencies, memoize at the call site if needed.
