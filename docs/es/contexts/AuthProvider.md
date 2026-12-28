# AuthProvider / useAuth

> 🇬🇧 [English](../../contexts/AuthProvider.md) | 🇮🇹 [Italiano](../../it/contexts/AuthProvider.md)

## Descripción general

`AuthProvider` es el contexto central de autenticación de `thecore-auth`. Gestiona el ciclo de vida de la sesión JWT: login, logout, expiración del token, renovación mediante heartbeat y auto-login con un token de backend. Depende de `ConfigProvider`, `LoadingProvider` y `AlertProvider`.

---

## Configuración

Colocar `AuthProvider` dentro de `ConfigProvider`, `LoadingProvider` y `AlertProvider`, y dentro de un contexto de React Router (usa `useNavigate` internamente). Al usar `PackageRoutes`, el anidamiento correcto ya está gestionado.

```jsx
import { BrowserRouter } from 'thecore-auth';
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
| `getSessionExpiredMessage` | `() => string \| null \| undefined` | Opcional. Decide el texto de la alerta de sesión expirada, que se muestra cuando una sesión termina por haber expirado (temporizador de sesión a punto de expirar, token de sesión almacenado ya expirado al recargar, heartbeat sin token de sesión). Una cadena no vacía se muestra tal cual; `undefined` mantiene `Sessione scaduta`; `null` o `''` no muestra ninguna alerta (el logout se produce igualmente). Sin la prop, la alerta no cambia |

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
| `retryAutoLogin` | `() => void` | Tras un auto-login fallido, lo ejecuta de nuevo sin recargar la página: borra `autoLoginError` (y `isCredentialLogin`) y envía una nueva petición de auto-login. No hace nada cuando `autoLogin` está desactivado, hay una petición de auto-login en curso o el usuario está autenticado |
| `isCredentialLogin` | `boolean` | Con `autoLogin` y `autoLoginCredentialFallback` activos: `true` una vez que el usuario inicia sesión mediante el formulario, o recarga con un token de sesión almacenado, hasta el siguiente `retryAutoLogin()`. En caso contrario siempre `false` |
| `login` | `(e?: Event, formData: object) => Promise<boolean>` | Envía credenciales; navega a `firstPrivatePath` en caso de éxito. Se resuelve con `true` cuando el usuario fue autenticado, con `false` cuando la petición falló o la respuesta no incluía token de sesión; nunca se rechaza. El usuario es informado de un fallo mediante una alerta de tipo danger (véase **Alertas de login fallido** en [Notas](#notas)) |
| `logout` | `() => void` | Limpia el almacenamiento y establece `isAuthenticated` a `false` |
| `createAxiosInstances` | `(onUnauthorized?, onNotFound?, onGenericError?) => Promise<AxiosInstance>` | Devuelve una instancia Axios configurada con interceptores de error |
| `fetchHeartbeat` | `() => Promise<void>` | Llama al endpoint heartbeat y renueva el token |
| `getTokenExpiry` | `(token?: string) => number \| undefined` | Decodifica el JWT y devuelve los milisegundos hasta la expiración menos `timeDeducted`; `undefined` para el token de backend cuando `autoLogin` está activo (nunca expira) |
| `checkTokenValidity` | `(token: string) => boolean` | Devuelve `true` si el token está presente y no ha expirado (un token está expirado a partir del segundo de su `exp`); siempre `true` para el token de backend cuando `autoLogin` está activo |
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
- Tras un auto-login correcto, el `backendToken` se guarda en `localStorage` bajo `accessToken`, la misma clave que usa un login con credenciales para el token de sesión: la instancia Axios lo envía como `Authorization: Bearer …` en cada petición. No es un JWT y no tiene expiración, por lo que `getTokenExpiry` y `checkTokenValidity` nunca desconectan al usuario por su causa.
- Con auto-login activo, solo la sesión abierta con el `backendToken` omite los temporizadores de sesión (sin expiración, sin heartbeat). Una sesión con token de sesión, p. ej. desde un `login()` con credenciales, los mantiene como sin auto-login: una sesión con expiración termina con la alerta de tipo danger "Sessione scaduta" cuando el token de sesión expira, y con `infiniteSession: true` el heartbeat la renueva. Cuando termina, el auto-login se ejecuta de nuevo, salvo que un auto-login anterior haya fallado (`autoLoginError` está establecido) y no se haya reintentado.
- Al recargar la página con auto-login activo, si `localStorage` aún contiene el `backendToken` configurado y el usuario, la sesión se restaura: no hay nueva petición de auto-login y el usuario permanece en la página recargada. Si falta el usuario, o el token almacenado difiere del `backendToken` configurado (p. ej. se cambió en `config.json`), el auto-login se ejecuta de nuevo y lleva al usuario a la página de aterrizaje.
- Cuando `infiniteSession: true`, `fetchHeartbeat` se llama en intervalos antes de la expiración del token para obtener uno nuevo sin re-login. Si el heartbeat falla, se desconecta al usuario. Si tiene éxito pero su respuesta no incluye el header `token`, también se desconecta al usuario, con la alerta de tipo danger "Sessione scaduta".
- Cuando `autoLoginError` está establecido (auto-login fallido), el efecto de auto-login no reintenta por sí solo: `Login` renderiza `DefaultAutoLoginFallback` o una página de fallback personalizada. `retryAutoLogin()` borra el error y ejecuta el auto-login de nuevo: `Login` muestra el loader mientras se ejecuta, y después la página de aterrizaje si tiene éxito, o el fallback con el nuevo error si falla.
- **Fallback de login con credenciales** (`autoLogin: true` y `autoLoginCredentialFallback: true`): cuando el auto-login falla, `Login` muestra el formulario de login más un botón para reintentar el auto-login en lugar del fallback. Una sesión abierta mediante el formulario (`isCredentialLogin` es `true`) se comporta como sin auto-login: temporizadores de sesión y heartbeat según la config, una recarga de la página con un token de sesión almacenado válido mantiene al usuario en la página sin auto-login, y cuando la sesión termina (logout, expiración, 401) el usuario encuentra el formulario de login con el botón de reintento y el auto-login no se ejecuta por sí solo. Una sesión abierta con el `backendToken` se comporta como sin la opción. Con la clave ausente o `false`, nada cambia.
- **Varias pestañas del mismo navegador** comparten una única sesión almacenada (`localStorage`), y cada pestaña sigue los cambios hechos en las demás:
  - cuando la sesión termina en otra pestaña (logout, expiración, un `401`, o el token de sesión almacenado pasa a ser ilegible), esta pestaña también termina su sesión: `isAuthenticated` pasa a `false`, las rutas protegidas devuelven al usuario a `/` y no se muestra ninguna alerta. Esta pestaña no escribe en el almacenamiento, que la otra pestaña ya ha establecido. En una instalación con auto-login, el auto-login se ejecuta de nuevo como tras un logout en la misma pestaña (no tras una sesión de fallback con login con credenciales);
  - cuando otra pestaña renueva el token de sesión del mismo usuario (mismo `id`), esta pestaña lo adopta en silencio y sus temporizadores de sesión siguen al nuevo token;
  - cuando otra pestaña almacena la sesión de un usuario distinto (`id` distinto), esta pestaña termina su sesión como arriba, de modo que nunca muestra la página de un usuario con la credencial de otro;
  - una pestaña que no ha iniciado sesión ignora un login hecho en otra pestaña: se queda donde está, no envía ningún heartbeat y no arma ningún temporizador de expiración para esa sesión, y la adopta solo al recargar.
- **Alertas de login fallido**: un `login` fallido muestra una sola alerta de tipo danger, en `Login`, en `SmartLogin` y cuando la app host lo llama directamente. Ninguna respuesta del servidor: la clave opcional `axiosErrors.networkError` de la config, o `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.` sin ella; `getAxiosErrorMessage` no se llama, porque no hay estado. Una respuesta correcta sin token de sesión: `axiosErrors.defaultMessage`, y el loader se cierra digan lo que digan `stopLoaderOnFinish` y `useCustomLoginTimeout`. Un estado de error: la alerta de error de axios descrita más abajo, que `getAxiosErrorMessage` puede suprimir. El heartbeat, el auto-login y las instancias creadas por `createAxiosInstances` siguen sin mostrar ninguna alerta cuando el servidor es inaccesible.
- `createAxiosInstances` acepta callbacks opcionales: `onUnauthorized` tiene como valor por defecto `logout`.
- **Renovación del token desde la respuesta** (`renewTokenFromResponse: true` en `config.json`, desactivada por defecto): cada respuesta 2xx de una instancia creada por `createAxiosInstances` que lleve un nuevo token de sesión en el header `Token` sustituye al token actual mediante el mismo setter que usa `login()`, de modo que el estado de autenticación, `localStorage` y el temporizador de la sesión a punto de expirar lo siguen: la sesión dura mientras el usuario siga usando la app. Funciona con ambos tipos de sesión, y también con una sesión de fallback con login con credenciales, que tiene un token de sesión; con `infiniteSession: true` cada renovación también rearma el intervalo del heartbeat. El header se ignora cuando la credencial almacenada no es un token de sesión válido (aún no hay token de sesión para la respuesta de `login()`, respuestas que llegan después de un logout, un token almacenado expirado o no válido, el backend token de una instalación con autologin, que nunca se sustituye), cuando contiene el token actual y cuando no es un JWT decodificable con un `exp` futuro (sin logout, y no se escribe nada en la consola). Un `401` sigue haciendo logout. El backend debe exponer el header mediante CORS (`Access-Control-Expose-Headers: Token`); de lo contrario el navegador lo oculta y no se renueva nada.
- **Orígenes de confianza**: con `trustedOrigins` en `config.json` (incluso `[]`), una instancia creada por `createAxiosInstances` envía el token de sesión solo al origen de `baseUri` y a los orígenes listados, y con `renewTokenFromResponse: true` adopta un nuevo token solo de sus respuestas; las peticiones a otros orígenes salen sin el token. Sin la clave envía el token a todos los orígenes y adopta un token renovado de cualquier respuesta 2xx, como antes: úsala solo hacia backends de confianza. Desde 1.0.0 una clave ausente equivale a `[]` (ver [fetchAxiosConfig](../utils/fetchAxiosConfig.md)).
- **Textos de error de axios desde código** (prop `getAxiosErrorMessage`): se llama con el estado y el error completo de axios cada vez que una instancia creada por `createAxiosInstances` muestra una alerta de error, de modo que un cambio de idioma en tiempo de ejecución se refleja en la siguiente alerta, incluso en una instancia creada antes. Su valor devuelto es el texto de la alerta tal cual (sin sufijo de estado); `undefined` recurre al texto de `config.json` (`unauthorized` para `401`, `notFound` para `404`, `defaultMessage` + estado + `data.error` en los demás casos); `null` o `''` no muestra ninguna alerta. En cualquier caso `onUnauthorized` / `onNotFound` / `onGenericError` se ejecutan igualmente, un `401` sigue eliminando el token y la promise sigue rechazándose.
- **Texto de la alerta de sesión expirada desde código** (prop `getSessionExpiredMessage`): se llama sin argumentos cada vez que la alerta de sesión expirada está a punto de mostrarse, es decir, cuando el temporizador de la sesión a punto de expirar hace logout del usuario (`infiniteSession: false`), cuando un token de sesión almacenado ya ha expirado al recargar (en ambos modos de sesión) y cuando el heartbeat de una sesión infinita no devuelve ningún token de sesión, de modo que un cambio de idioma en tiempo de ejecución se refleja en la siguiente alerta. Su valor devuelto es el texto de la alerta tal cual; `undefined` recurre a `Sessione scaduta`; `null` o `''` no muestra ninguna alerta. El logout se produce en cualquier caso. La alerta de token no válido (`Token non valido`) y las alertas de error de axios no se ven afectadas.
