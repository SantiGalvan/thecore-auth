# useAuthStorage

> [English](../../../docs/en/hooks/useAuthStorage.md) | [Versione italiana](../../it/hooks/useAuthStorage.md)

## Descripción general

`useAuthStorage` gestiona los dos valores de autenticación almacenados en `localStorage` — el token de acceso y el objeto de usuario — a través de una interfaz unificada. Está construido sobre [`useStorage`](./useStorage.md) y es utilizado internamente por `AuthProvider`.

## Importación

```js
import { useAuthStorage } from 'thecore-auth';
```

## Parámetros

Este hook no acepta parámetros.

## Valor de retorno

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `token` | `string | null` | Token JWT de acceso leído de la clave `localStorage` `"accessToken"`. |
| `user` | `object | null` | Objeto de usuario leído de la clave `localStorage` `"user"`. |
| `setToken` | `(value) => void` | Persiste un nuevo token de acceso en el estado y en `localStorage`. |
| `setUser` | `(value) => void` | Persiste un nuevo objeto de usuario en el estado y en `localStorage`. |
| `storageLogout` | `() => void` | Elimina tanto `"accessToken"` como `"user"` de `localStorage` y restablece el estado a `null`. |

## Uso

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
    return <button onClick={() => handleLogin({ accessToken: 'abc', user: { name: 'Alice' } })}>Iniciar sesión</button>;
  }

  return (
    <div>
      <p>Conectado como {user?.name}</p>
      <button onClick={handleLogout}>Cerrar sesión</button>
    </div>
  );
}
```

## Notas

- `token` y `user` se leen de `localStorage`, por lo que la sesión sobrevive a los refrescos de página. Una clave que falta se lee como `null` y la lectura nunca escribe en `localStorage`.
- Cada llamada comparte la misma sesión almacenada: cuando `AuthProvider` inicia sesión, renueva el token de sesión (heartbeat o renovación desde el token de la respuesta), cierra sesión, o una petición autenticada recibe un 401, todos los componentes montados que usan `useAuthStorage` se vuelven a renderizar con los nuevos valores. Un valor establecido desde un componente lo ven todos los demás.
- Un valor almacenado que no es JSON válido se lee como `null` (sin sesión), con un único `console.error` que no incluye el valor. Si `localStorage` rechaza una escritura (cuota excedida, almacenamiento bloqueado), el nuevo valor se mantiene en memoria para todos los llamadores hasta que una escritura posterior tenga éxito.
- `storageLogout` elimina solo las claves `"accessToken"` y `"user"`; **no** llama a `localStorage.clear()`, por lo que las claves no relacionadas se conservan.
- Solo los cambios hechos mediante `useAuthStorage` o por `AuthProvider` llegan a los componentes montados. Un valor escrito directamente en `localStorage` (o mediante `useStorage` con la misma clave) se lee en el siguiente render pero no lo provoca.
- Los cambios hechos en otra pestaña del mismo navegador (login, renovación, logout, un 401) también llegan a todos los componentes montados: el hook escucha el evento `storage` del navegador para las claves `"accessToken"` y `"user"`. Cómo reacciona `AuthProvider` a ellos se describe en [AuthProvider](../contexts/AuthProvider.md).
- `setToken` y `setUser` aceptan un valor o una función updater (`previous => next`), como el setter de `useState`.
- `setToken`, `setUser` y `storageLogout` mantienen la misma identidad entre renders, como el setter de `useState`, por lo que pueden incluirse como dependencias de effects o de `useCallback` sin provocar que se vuelvan a ejecutar.
- Preferir consumir el estado de autenticación a través de `useAuth` (el hook `AuthContext`) en lugar de llamar directamente a `useAuthStorage` — `AuthProvider` ya gestiona estos valores por ti.
