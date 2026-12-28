# ConfigProvider / useConfig

> 🇬🇧 [English](../../contexts/ConfigProvider.md) | 🇮🇹 [Italiano](../../it/contexts/ConfigProvider.md)

## Descripción general

`ConfigProvider` lee `public/config.json` (la configuración del bundle) en tiempo de ejecución, superpone la configuración del dispositivo opcional y pone a disposición cada clave del resultado en toda la aplicación a través de `useConfig()`. También inyecta funciones de utilidad para acceso a IndexedDB, formateo de fechas y generación de claves de sesión. Si no se puede leer ni la configuración del bundle ni una configuración del dispositivo, renderiza una `ErrorPage` con una plantilla de configuración.

---

## Configuración

Colocar `ConfigProvider` en la raíz del árbol, envolviendo todos los demás providers.

```jsx
import { ConfigProvider } from 'thecore-auth';

function App() {
  return (
    <ConfigProvider>
      {/* todos los demás providers y tu app */}
    </ConfigProvider>
  );
}
```

`public/config.json` debe existir. Ejemplo mínimo:

```json
{
  "baseUri": "https://api.example.com",
  "authenticatedEndpoint": "/auth/login",
  "usersEndpoint": "/users",
  "heartbeatEndpoint": "/auth/heartbeat",
  "firstPrivatePath": "/dashboard/",
  "firstPrivateTitle": "Dashboard",
  "infiniteSession": true,
  "timeDeducted": 30000,
  "renewTokenFromResponse": false,
  "alertTimeout": 5000,
  "axiosTimeout": 10000,
  "axiosErrors": {
    "unauthorized": "Sesión expirada",
    "notFound": "Recurso no encontrado",
    "defaultMessage": "Se ha producido un error",
    "networkError": "No se puede conectar con el servidor. Comprueba la conexión de red e inténtalo de nuevo."
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "accessibleLogin": false,
  "passwordReveal": "never",
  "backendToken": "",
  "isDebug": false,
  "stopLoaderOnFinish": true
}
```

`axiosErrors.networkError` es opcional: es el texto de la alerta que se muestra cuando un login no
recibe respuesta del servidor. Sin ella la alerta dice `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.`

`accessibleLogin` es opcional, `false` por defecto: con `true`, `Login` tiene un contraste más marcado,
controles más grandes y, si `passwordReveal` lo pide, un control para mostrar la contraseña
([Login accesible](../pages/Login.md#login-accesible)). Una configuración del dispositivo puede establecerla para un solo dispositivo.
Desde la 1.0.0 el login accesible está siempre activo y la clave se elimina ([Actualización a la 1.0.0](../../../DOCUMENTATION_ES.md#actualización-a-la-100)).

`passwordReveal` es opcional y solo se lee con `accessibleLogin: true`: con `"never"` (por defecto cuando la
clave está ausente) no hay control para mostrar la contraseña, `"timed"` vuelve a ocultar la contraseña
mostrada tras 10 segundos, `"toggle"` la deja visible hasta que el usuario la oculta. Cualquier otro
valor cuenta como `"never"` y registra un warning ([Mostrar la contraseña](../pages/Login.md#mostrar-la-contraseña)).

---

## API del hook

```js
const config = useConfig();
```

Todas las claves de `config.json` están disponibles directamente. Además, `ConfigProvider` inyecta:

| Valor | Tipo | Descripción |
|---|---|---|
| `version` | `string \| undefined` | Versión del paquete leída desde `package.json` (o `/package.json` en producción); `undefined` cuando no se puede leer el `/package.json` de la app host |
| `sessionKey` | `string \| null` | Clave de sesión única almacenada en `sessionStorage`; `null` si `hasSessionKey` es falsy |
| `activity` | `object` | Señales de actividad del usuario del hook interno `useUserActivity` |
| `setCurrentDate` | `() => string` | Devuelve fecha/hora actual en formato `"dd/mm/yyyy hh:mm:ss"` |
| `openIndexedDB` | `(dbName, storeName) => Promise<IDBDatabase>` | Abre (o crea) una base de datos IndexedDB |
| `getDataIndexedDB` | `(dbName, storeName, key) => Promise<any>` | Lee un registro por clave de un store IndexedDB |
| `setDataIndexedDB` | `(dbName, storeName, data) => Promise<IDBValidKey>` | Escribe un registro en un store IndexedDB (requiere `data.id`) |
| `generateUniqueId` | `(dbName, storeName) => Promise<number>` | Devuelve un ID numérico único no presente aún en el store |
| `deviceConfig` | `object \| null` | La configuración del dispositivo almacenada en este dispositivo, tal como se guardó; `null` cuando no hay ninguna. Ver [Configuración del dispositivo](#configuración-del-dispositivo) |
| `saveDeviceConfig` | `(input) => Promise<void>` | Almacena una configuración del dispositivo y la aplica al instante. `input`: un objeto, una cadena JSON o un `File`/`Blob` (p. ej. el archivo elegido en `ConfigFileReaderAllBrowser`). Se rechaza, sin almacenar nada, cuando `input` no es un objeto JSON (`SyntaxError` para JSON mal formado, `TypeError` para un array, `null` o un valor que no es objeto) |
| `clearDeviceConfig` | `() => Promise<void>` | Elimina la configuración del dispositivo y vuelve al instante a la configuración del bundle |
| `setDataWithAutoId` | `(dbName, storeName, data) => Promise<IDBValidKey>` | Escribe un registro asignando un ID numérico único auto-generado si `data.id` falta, y resuelve el ID con el que se guardó el registro. Se conserva un `id` de `0`. El `id` generado también se escribe en el objeto `data` que recibe. |

### Configuración del dispositivo

Todos los dispositivos que ejecutan la misma build leen el mismo `/config.json` del bundle. Una app
host que necesita valores por dispositivo (por ejemplo el `backendToken` o el `appKey` propios de un
dispositivo) deja que el usuario elija un `config.json` en el dispositivo y lo pasa a
`saveDeviceConfig`. Las apps host que nunca la llaman se comportan exactamente como antes.
Contexto: [ADR 0006](../../en/adr/0006-device-config-overlays-bundled-config.md).

- **Superposición.** La configuración efectiva es la configuración del bundle con la configuración
  del dispositivo superpuesta, de forma superficial: una clave de la configuración del dispositivo
  sustituye a la misma clave de la configuración del bundle, objetos anidados incluidos (p. ej.
  `axiosErrors`), así que hay que proporcionar un objeto anidado completo. Las claves que la
  configuración del dispositivo no incluye conservan su valor del bundle.
- **Los valores calculados prevalecen.** `version`, `sessionKey`, `activity`, `deviceConfig`, las
  funciones de la configuración del dispositivo y los helpers de IndexedDB/fecha no pueden ser
  sobrescritos por una configuración del dispositivo ni por la configuración del bundle: una
  configuración que incluye una de estas claves la ve descartada. `isDevelopment`, `hasSessionKey` y
  `appKey` se leen de la configuración efectiva como cualquier otra clave.
- **Persistencia.** La configuración del dispositivo se almacena en IndexedDB (base de datos
  `thecore-auth-device-config`, store `deviceConfig`) y se aplica en cada arranque, entre builds nuevas, hasta que
  se reemplaza o se elimina. La base de datos la crea el primer `saveDeviceConfig`: una app host que
  nunca guarda una no obtiene ninguna base de datos. Los guardados y eliminaciones se aplican en el
  orden en que se llaman.
- **Arranque.** La configuración del bundle y la del dispositivo se leen en paralelo. Con una
  configuración del dispositivo almacenada, la app arranca incluso cuando falta `/config.json` (un
  warning en la consola lo indica); `ErrorPage` aparece solo cuando faltan ambas, también tras `clearDeviceConfig()` en un dispositivo sin
  configuración del bundle. Si no se puede leer
  la configuración del dispositivo, un warning en la consola lo indica y se aplica solo la
  configuración del bundle. Un primer arranque sin ninguna de las dos no puede mostrar un selector:
  hay que incluir una configuración del bundle para preparar un dispositivo.
- **Sesión.** Guardar o eliminar actualiza la configuración sin recargar y no toca la sesión. Pide el
  archivo antes del login; si cambia `baseUri` o `backendToken` mientras un usuario ha iniciado
  sesión, recarga o cierra la sesión tras guardar. Un `sessionKey` ya almacenado para la pestaña
  conserva su prefijo hasta la siguiente sesión del navegador, aunque cambie `appKey`.
- **Peticiones.** `AuthProvider` y cada instancia de `createAxiosInstances` usan la configuración
  efectiva, así que `baseUri`, `axiosErrors` y `trustedOrigins` de una configuración del dispositivo
  se aplican a ellas; una instancia conserva la configuración con la que se creó
  ([ADR 0014](../../en/adr/0014-axios-reads-the-effective-config.md),
  [fetchAxiosConfig](../utils/fetchAxiosConfig.md)).

```jsx
import { useState } from 'react';
import { ConfigFileReaderAllBrowser, useConfig } from 'thecore-auth';

function DeviceSetup() {
  const { deviceConfig, saveDeviceConfig, clearDeviceConfig } = useConfig();
  const [error, setError] = useState(null);

  const handleFileChange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      await saveDeviceConfig(file);
      setError(null);
    } catch {
      setError('El archivo seleccionado no es un config.json válido');
    }
  };

  if (deviceConfig) return <button onClick={clearDeviceConfig}>Usar la configuración predeterminada</button>;

  return (
    <>
      <ConfigFileReaderAllBrowser handleFileChange={handleFileChange} />
      {error && <p>{error}</p>}
    </>
  );
}
```

### Stores de IndexedDB

Cada helper que recibe un `storeName` crea ese store (key path `id`) en el primer uso, incluso
cuando la base de datos ya existe con otros stores. IndexedDB añade un store solo mediante una
actualización de versión, por lo que los helpers abren la base de datos en su versión actual y,
cuando falta el store, aumentan la versión en uno.

- `getDataIndexedDB` y `setDataIndexedDB` cierran su conexión cuando la transacción se completa.
- La conexión que devuelve `openIndexedDB` permanece abierta hasta que se llama a `db.close()`. Se
  cierra sola cuando una llamada posterior añade un store a la misma base de datos, así que no hay
  que conservarla entre llamadas de ese tipo.
- Si otra conexión a la base de datos no se cierra en `versionchange` (por ejemplo una abierta por
  `useIndexedDB` sobre la misma base de datos, o por otra pestaña), añadir un store se rechaza con
  una `DOMException` llamada `BlockedError` en lugar de esperar.

---

## Uso

```jsx
import { useConfig } from 'thecore-auth';

function ApiExample() {
  const {
    baseUri,
    heartbeatEndpoint,
    isDebug,
    setCurrentDate,
    getDataIndexedDB,
    setDataWithAutoId,
  } = useConfig();

  const saveRecord = async () => {
    await setDataWithAutoId('myApp', 'logs', { message: 'Acción realizada' });
    if (isDebug) console.log('[App]: registro guardado a las', setCurrentDate());
  };

  return (
    <div>
      <p>API base: {baseUri}</p>
      <p>Heartbeat: {heartbeatEndpoint}</p>
      <button onClick={saveRecord}>Guardar log</button>
    </div>
  );
}
```

---

## Notas

- `ConfigProvider` renderiza `ErrorPage` (no `null`) hasta que la configuración esté cargada; el mensaje de error aparece solo cuando no se puede leer ni la configuración del bundle ni una configuración del dispositivo. Los hijos nunca se montan con un objeto config vacío.
- `fetchConfig` está protegido por un flag `useRef` que garantiza que se ejecuta exactamente una vez, incluso en React Strict Mode.
- En desarrollo (`isDevelopment: true` en config), la versión se lee de `package.json` en tiempo de compilación. En producción se obtiene de `/package.json` en tiempo de ejecución. Si esa petición falla, responde con un estado distinto de 2xx o devuelve un cuerpo que no es un objeto JSON, la app host se renderiza igualmente: `version` es `undefined` (por lo que la insignia de versión del login se oculta salvo que se defina `customVersion`) y un warning en la consola indica que no se pudo leer el `package.json` de la app host.
- `renewTokenFromResponse` (opcional, `false` si falta): cuando es `true`, `AuthProvider` renueva el token de sesión desde el header `Token` de cada respuesta correcta. Ver [AuthProvider](./AuthProvider.md).
- `hasSessionKey: true` + cadena `appKey` opcional genera un UUID con prefijo almacenado en `sessionStorage`. La clave persiste durante toda la vida útil de la pestaña del navegador.
- `showHeaderButton` está **obsoleta y sale de thecore-auth en la 1.0.0** ([ADR 0016](../../en/adr/0016-product-components-leave-at-1-0-0.md)): solo la lee el [`Header`](../components/SpotRfidHeader.md) obsoleto. Cuando la clave está en la configuración efectiva (del bundle o del dispositivo, sea cual sea su valor), un warning en consola por carga de página pide gestionarla en la app host; con [`AppHeader`](../components/AppHeader.md), pasa `showBack`. La clave sigue siendo legible mediante `useConfig()` hasta entonces.
