# AuthProvider / useAuth

> 🇬🇧 [English](../../contexts/AuthProvider.md) | 🇮🇹 [Italiano](../../it/contexts/AuthProvider.md)

## Descripción general

`AuthProvider` es el contexto central de autenticación de `thecore-auth`. Gestiona el ciclo de vida de la sesión JWT: login, logout, expiración del token, renovación mediante heartbeat y auto-login con un token de backend. Depende de `ConfigProvider`, `LoadingProvider` y `AlertProvider`.

---

## Configuración

Colocar `AuthProvider` dentro de `ConfigProvider`, `LoadingProvider` y `AlertProvider`, y dentro de un contexto de React Router (usa `useNavigate` internamente). Al usar `PackageRoutes`, el anidamiento correcto ya está gestionado.

```jsx
import { BrowserRouter } from 'react-router-dom';
import {
  ConfigProvider,
  AlertProvider,
  LoadingProvider,
  AuthProvider,
} from 'thecore-auth';

function App() {
  return (
    <BrowserRouter>
      <ConfigProvider>
        <AlertProvider>
          <LoadingProvider>
            <AuthProvider>
              {/* tu app */}
            </AuthProvider>
          </LoadingProvider>
        </AlertProvider>
      </ConfigProvider>
    </BrowserRouter>
  );
}
```

### Props

| Prop | Tipo | Descripción |
|---|---|---|
| `children` | `ReactNode` | Tu app |
| `getAxiosErrorMessage` | `(status: number, error: AxiosError) => string \| null \| undefined` | Opcional. Decide el texto de cada alerta de error de axios, incluidas las peticiones del propio paquete (login, heartbeat, autologin). Una cadena no vacía se muestra tal cual; `undefined` mantiene el texto de `config.json` para ese estado; `null` o `''` no muestra ninguna alerta. Sin la prop, las alertas no cambian |
| `getSessionExpiredMessage` | `() => string \| null \| undefined` | Opcional. Decide el texto de la alerta de sesión expirada, que se muestra cuando termina una sesión a punto de expirar. Una cadena no vacía se muestra tal cual; `undefined` mantiene `Sessione scaduta`; `null` o `''` no muestra ninguna alerta (el logout se produce igualmente). Sin la prop, la alerta no cambia |

```jsx
<AuthProvider
  getAxiosErrorMessage={(status, error) =>
    status === 401 ? t('errors.sessionExpired') : undefined
  }
  getSessionExpiredMessage={() => t('errors.sessionExpired')}
>
  {/* your app */}
</AuthProvider>
```

---

## API del hook

```js
const auth = useAuth();
```

| Valor | Tipo | Descripción |
|---|---|---|
| `isAuthenticated` | `boolean \| null` | `null` durante la comprobación inicial, `true` si autenticado, `false` en caso contrario |
| `setIsAuthenticated` | `(value: boolean) => void` | Establece el estado de autenticación directamente |
| `autoLoginError` | `Error \| null` | Se establece cuando el auto-login con `backendToken` falla |
| `login` | `(e?: Event, formData: object) => Promise<void>` | Envía credenciales; navega a `firstPrivatePath` en caso de éxito |
| `logout` | `() => void` | Limpia el almacenamiento y establece `isAuthenticated` a `false` |
| `createAxiosInstances` | `(onUnauthorized?, onNotFound?, onGenericError?) => Promise<AxiosInstance>` | Devuelve una instancia Axios configurada con interceptores de error |
| `fetchHeartbeat` | `() => Promise<void>` | Llama al endpoint heartbeat y renueva el token |
| `getTokenExpiry` | `(token?: string) => number \| undefined` | Decodifica el JWT y devuelve los milisegundos hasta la expiración menos `timeDeducted` |
| `checkTokenValidity` | `(token: string) => boolean` | Devuelve `true` si el token está presente y no ha expirado |
| `fetchUser` | `(token: string) => Promise<void>` | Obtiene datos del usuario con el token proporcionado (usado para auto-login) |
| `handleLoad` | `() => void` | Valida el token almacenado al recargar la página |

---

## Uso

```jsx
import { useAuth } from 'thecore-auth';

function Dashboard() {
  const { isAuthenticated, logout, createAxiosInstances } = useAuth();

  const fetchData = async () => {
    // createAxiosInstances devuelve una instancia Axios preconfigurada
    // con cabeceras de autorización e interceptores de error
    const axios = await createAxiosInstances();
    const res = await axios.get('/api/data');
    console.log(res.data);
  };

  if (isAuthenticated === null) return <p>Cargando...</p>;
  if (!isAuthenticated) return <p>No autenticado</p>;

  return (
    <div>
      <button onClick={fetchData}>Obtener datos</button>
      <button onClick={logout}>Cerrar sesión</button>
    </div>
  );
}
```

---

## Notas

- `isAuthenticated` comienza como `null` (no `false`) para distinguir "aún no comprobado" de "comprobado y no autenticado". Gestionar el caso `null` antes de renderizar UI protegida.
- El auto-login se activa cuando `autoLogin: true` en `config.json` e `isAuthenticated` es `false`. El `backendToken` debe estar configurado en config.
- Cuando `infiniteSession: true`, `fetchHeartbeat` se llama en intervalos antes de la expiración del token para obtener uno nuevo sin re-login.
- Cuando `autoLoginError` está establecido (auto-login fallido), el efecto de auto-login no reintentará — renderizar `DefaultAutoLoginFallback` o una página de fallback personalizada.
- `createAxiosInstances` acepta callbacks opcionales: `onUnauthorized` tiene como valor por defecto `logout`.
- **Renovación del token desde la respuesta** (`renewTokenFromResponse: true` en `config.json`, desactivada por defecto): cada respuesta 2xx de una instancia creada por `createAxiosInstances` que lleve un nuevo token de sesión en el header `Token` sustituye al token actual mediante el mismo setter que usa `login()`, de modo que el estado de autenticación, `localStorage` y el temporizador de la sesión a punto de expirar lo siguen: la sesión dura mientras el usuario siga usando la app. Funciona con ambos tipos de sesión; con `infiniteSession: true` cada renovación también rearma el intervalo del heartbeat. El header se ignora cuando no hay ningún token de sesión almacenado (la respuesta de `login()`, las respuestas que llegan después de un logout), con autologin (el backend token nunca se sustituye), cuando contiene el token actual y cuando no es un JWT decodificable con un `exp` futuro (sin logout; un warning en consola solo con `tokenLog: true`). Un `401` sigue haciendo logout. El backend debe exponer el header mediante CORS (`Access-Control-Expose-Headers: Token`); de lo contrario el navegador lo oculta y no se renueva nada.
- **Textos de error de axios desde código** (prop `getAxiosErrorMessage`): se llama con el estado y el error completo de axios cada vez que una instancia creada por `createAxiosInstances` muestra una alerta de error, de modo que un cambio de idioma en tiempo de ejecución se refleja en la siguiente alerta, incluso en una instancia creada antes. Su valor devuelto es el texto de la alerta tal cual (sin sufijo de estado); `undefined` recurre al texto de `config.json` (`unauthorized` para `401`, `notFound` para `404`, `defaultMessage` + estado + `data.error` en los demás casos); `null` o `''` no muestra ninguna alerta. En cualquier caso `onUnauthorized` / `onNotFound` / `onGenericError` se ejecutan igualmente, un `401` sigue eliminando el token y la promise sigue rechazándose.
- **Texto de la alerta de sesión expirada desde código** (prop `getSessionExpiredMessage`): se llama sin argumentos cada vez que la alerta de sesión expirada está a punto de mostrarse, es decir, cuando el temporizador de la sesión a punto de expirar hace logout del usuario (`infiniteSession: false`), de modo que un cambio de idioma en tiempo de ejecución se refleja en la siguiente alerta. Su valor devuelto es el texto de la alerta tal cual; `undefined` recurre a `Sessione scaduta`; `null` o `''` no muestra ninguna alerta. El logout se produce en cualquier caso. La alerta de token no válido (`Token non valido`) y las alertas de error de axios no se ven afectadas.
