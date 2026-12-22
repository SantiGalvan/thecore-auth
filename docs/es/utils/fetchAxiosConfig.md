# fetchAxiosConfig

> [English](../../utils/fetchAxiosConfig.md) | [Versione italiana](../../it/utils/fetchAxiosConfig.md)

## Descripción general

`fetchAxiosConfig` es una factory asíncrona que crea una instancia [Axios](https://axios-http.com/) preconfigurada. Lee `baseURL` y los mensajes de error de la config que pases en `options.config` (con `AuthProvider`, la configuración efectiva, configuración del dispositivo incluida) o, sin ella, desde `/config.json`, inyecta automáticamente el token JWT de acceso desde `localStorage` en cada petición y gestiona los errores HTTP `401`, `404` y genéricos a través de un único response interceptor.

Sin `options.config`, `/config.json` se carga una sola vez por página, incluso cuando varias llamadas se ejecutan al mismo tiempo. Cada llamada devuelve una nueva instancia Axios cuyo response interceptor ejecuta las callbacks pasadas a **esa** llamada, de modo que páginas distintas (o un `AuthProvider` remontado) tienen su propia gestión de errores.

## Importación

```js
import { fetchAxiosConfig } from 'thecore-auth';
```

## Funciones

### `fetchAxiosConfig(alert, onUnauthorized, onNotFound, onGenericError, options?)`

Crea una instancia Axios configurada para la aplicación actual, vinculada a las callbacks pasadas a esta llamada.

| Nombre | Tipo | Descripción |
|--------|------|-------------|
| `alert` | `(type: string, message: string) => void` \| `undefined` | Callback invocado para mostrar una notificación de error. `type` es siempre `'danger'`. Típicamente la función `alert` de `useAlert`. |
| `onUnauthorized` | `() => void` \| `undefined` | Llamado cuando se recibe una respuesta `401`. Úsalo para redirigir al usuario a la página de login. |
| `onNotFound` | `(error: AxiosError) => void` \| `undefined` | Llamado cuando se recibe una respuesta `404`. |
| `onGenericError` | `(error: AxiosError) => void` \| `undefined` | Llamado para cualquier otro estado de error HTTP. |
| `options` | `{ config?: object, onTokenRenewed?: (token: string) => void, getErrorMessage?: (status: number, error: AxiosError) => string \| null \| undefined, isStale?: () => boolean }` \| `undefined` | Opcional; **`config` es obligatorio desde 1.0.0**. `config` es un objeto de config completo, normalmente `useConfig()`: si se proporciona, `baseUri`, `axiosErrors` y `trustedOrigins` salen de él y `/config.json` no se obtiene (ver **Configuración efectiva** más abajo). `onTokenRenewed` se llama con el valor del header `Token` de cada respuesta 2xx que lo incluya. `getErrorMessage` decide el texto de la alerta de cada respuesta de error (ver más abajo). `isStale` marca la respuesta de una sesión que ha terminado (ver más abajo). Sin `config`, la función lee `/config.json` como antes y registra un warning en consola por carga de página. |

**Devuelve:** `Promise<AxiosInstance>` — una instancia Axios configurada para este llamante (`undefined` si `/config.json` no puede cargarse, o si la config no tiene `axiosErrors`).

**Estructura de la config** (`options.config` o `/config.json`):

```json
{
  "baseUri": "https://api.example.com",
  "trustedOrigins": ["https://reports.example.com"],
  "axiosErrors": {
    "unauthorized": "Sesión expirada. Inicia sesión de nuevo.",
    "notFound": "El recurso solicitado no fue encontrado.",
    "defaultMessage": "Se produjo un error."
  }
}
```

`trustedOrigins` es opcional (ver **Orígenes de confianza** más abajo).

**Comportamiento del request interceptor:**
- Con `trustedOrigins` presente, una petición a un origen que no es de confianza sale sin ningún header `Authorization` (tampoco uno establecido por ti); las reglas siguientes se aplican solo a los orígenes de confianza.
- Lee `accessToken` desde `localStorage` (almacenado como cadena JSON).
- Si existe el token, establece `Authorization: Bearer <token>` en la petición.
- Si no existe ningún token y no hay ya un header `Authorization`, lo elimina por completo.

**Comportamiento del response interceptor:**

| Estado | Acción |
|--------|--------|
| `2xx` con un header `Token` | Llama a `options.onTokenRenewed(token)` si se proporciona; la respuesta se devuelve sin cambios |
| `401` | Elimina `accessToken` de `localStorage`, llama a `alert('danger', unauthorized)`, llama a `onUnauthorized()` |
| `404` | Llama a `alert('danger', notFound)`, llama a `onNotFound(error)` |
| Otros errores | Llama a `alert('danger', defaultMessage + status + data.error)`, llama a `onGenericError(error)` |

Todos los casos de error rechazan de nuevo la promise, de modo que el `.catch()` / `try-catch` del llamante sigue ejecutándose.

**Respuestas de una sesión terminada** (`options.isStale`): si se proporciona, se llama cuando llega cada respuesta. Si devuelve `true`, la sesión para la que se envió la petición ha terminado (por ejemplo un logout, o otro login, mientras la petición estaba en curso): el interceptor omite todas las acciones de la tabla anterior (ni `onTokenRenewed`, ni alerta, ni eliminación de `accessToken`, ni callback) y solo devuelve la respuesta o rechaza de nuevo el error. `AuthProvider` lo pasa para el heartbeat, de modo que una respuesta tardía del heartbeat no pueda terminar ni reemplazar la sesión posterior.

**Textos de error desde código** (`options.getErrorMessage`): si se proporciona, se llama con el estado y el error completo de axios (de modo que los códigos de error del cuerpo de la respuesta son accesibles) en el momento de cada alerta de error, y su valor devuelto decide el texto:

| Valor devuelto | Alerta |
|----------------|--------|
| Cadena no vacía | Se muestra tal cual, sin el sufijo del estado |
| `undefined` | El texto de `config.json` de la tabla anterior para ese estado |
| `null` o `''` | Ninguna alerta |

Las callbacks, la eliminación del token en el `401` y el rechazo ocurren en todos los casos.

```js
const axios = await fetchAxiosConfig(alert, onUnauthorized, undefined, undefined, {
  getErrorMessage: (status, error) => {
    if (status === 401) return t('errors.sessionExpired');
    if (error.response?.data?.code) return t(`errors.${error.response.data.code}`);
    return undefined; // keep the config.json text
  },
  config, // from useConfig()
});
```

```js
const axios = await fetchAxiosConfig(
  (type, msg) => showToast(type, msg),
  () => navigate('/login'),
  (err) => console.warn('Not found', err),
  (err) => console.error('Server error', err),
  { config },   // from useConfig()
);

const { data } = await axios.get('/users/me');
```

---

## Uso

```jsx
import { fetchAxiosConfig, useAlert, useConfig, useNavigate } from 'thecore-auth';
import { useEffect, useState } from 'react';

function UserProfile() {
  const { alert } = useAlert();
  const config = useConfig();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const loadProfile = async () => {
      const axios = await fetchAxiosConfig(
        alert,
        () => navigate('/login'),   // redirige al login en 401
        (err) => console.warn('Not found:', err.response?.config?.url),
        (err) => console.error('Error inesperado:', err),
        { config },                 // configuración efectiva, obligatoria desde 1.0.0
      );

      const { data } = await axios.get('/users/me');
      setProfile(data);
    };

    loadProfile();
  }, []);

  if (!profile) return <p>Cargando...</p>;

  return (
    <div>
      <h1>{profile.name}</h1>
      <p>{profile.email}</p>
    </div>
  );
}
```

## Notas

- **Configuración efectiva** (ADR 0014): `AuthProvider` pasa la configuración efectiva (la configuración del bundle con la configuración del dispositivo superpuesta) como `options.config` a cada instancia que crea, incluidas sus propias peticiones, así que una configuración del dispositivo que establece `baseUri`, `axiosErrors` o `trustedOrigins` también los mueve, y una configuración del dispositivo sola basta para iniciar sesión. Cuando llames a `fetchAxiosConfig` directamente, pasa `{ config: useConfig() }` para obtener lo mismo; sin ella, la instancia lee solo el `/config.json` del bundle. Una instancia conserva la config con la que se creó: tras `saveDeviceConfig` o `clearDeviceConfig`, crea una instancia nueva.
- **`config` es obligatorio desde 1.0.0** (ADR 0014): la obtención de `/config.json` se elimina, y una llamada sin `config` registra un error y devuelve `undefined`. Hasta entonces, esa llamada funciona como antes y registra un warning en consola por carga de página. Pasa `{ config: useConfig() }` hoy y nada cambia en la actualización. Fuera de React, donde `useConfig()` no está disponible, carga la config tú mismo y pasa el objeto completo.
- **Una instancia por llamada, config cargada una sola vez**: `/config.json` se obtiene una vez por carga de página y lo comparten todas las llamadas; si la carga falla, la siguiente llamada lo obtiene de nuevo. Cada llamada devuelve su propia instancia, por lo que los interceptores o valores por defecto que añadas a una instancia no afectan a las demás: conserva una referencia a la instancia que configuraste. Las callbacks de una instancia son las pasadas al crearla; una instancia conservada de antes del remontaje de un `AuthProvider` sigue llamando al `logout` del proveedor antiguo, así que tras un remontaje pide una nueva a `createAxiosInstances`.
- **Fuente del token**: el token se lee desde `localStorage` en cada petición (dentro del request interceptor), por lo que los refresh del token se reflejan automáticamente sin recrear la instancia.
- **Errores de configuración**: si `/config.json` no puede obtenerse o analizarse, o la config (obtenida o pasada) no tiene `axiosErrors`, la factory registra el error en consola y devuelve `undefined`. En los llamantes, verifica el valor devuelto antes de usarlo.
- **Renovación del token**: `onTokenRenewed` solo informa del header; decidir si se adopta el token corresponde a la callback. `AuthProvider` pasa la suya cuando `renewTokenFromResponse` es `true` (ver [AuthProvider](../contexts/AuthProvider.md)). El backend debe exponer el header mediante CORS (`Access-Control-Expose-Headers: Token`); de lo contrario el navegador lo oculta y no se renueva nada.
- **Orígenes de confianza** (ADR 0012): cuando `config.json` tiene la clave `trustedOrigins` (un array de orígenes, incluso `[]`), los orígenes de confianza son el origen de `baseUri` más los listados. El request interceptor establece `Authorization` solo para un origen de confianza y lo elimina en caso contrario (la petición no se bloquea), y `onTokenRenewed` recibe el header `Token` solo de una respuesta de un origen de confianza. El origen de una petición es la URL a la que axios la envía: una URL relativa cuenta como `baseURL`, una absoluta o protocol-relative como ella misma, y una URL que no puede analizarse, como origen que no es de confianza. Los orígenes se comparan por esquema, host y puerto (`https://api.example.com:443/v2` y `https://api.example.com` son el mismo origen). Una entrada que no sea un origen válido se ignora con un solo `console.warn`; un valor que no sea un array cuenta como `[]`, con un solo warning. Sin la clave todos los orígenes son de confianza, como antes: usa la instancia solo hacia backends de confianza, y una instancia simple (`axios.create()` del re-export de `axios`) para URLs de terceros. Desde 1.0.0 una clave ausente equivale a `[]`.
- **Textos de error**: `AuthProvider` pasa su prop `getAxiosErrorMessage` como `getErrorMessage` a cada instancia que crea, incluidas sus propias peticiones (ver [AuthProvider](../contexts/AuthProvider.md)).
- **Todos los parámetros callback son opcionales**: pasa `undefined` para los manejadores que no necesites. El interceptor usa optional chaining (`?.`) para todas las callbacks.
- Sin `options.config`, la factory depende de `/config.json` servido en la raíz del servidor dev/prod. En los tests, mockea `fetch` o proporciona un archivo de config local.
