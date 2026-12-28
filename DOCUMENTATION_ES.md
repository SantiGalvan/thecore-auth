# thecore-auth — Documentación (Español)

> 🇬🇧 [Documentation in English](https://github.com/SantiGalvan/thecore-auth/blob/main/README.md) | 🇮🇹 [Documentazione in Italiano](https://github.com/SantiGalvan/thecore-auth/blob/main/DOCUMENTATION_IT.md)

> Versión: 0.0.242 | Licencia: MIT | Autor: Santiago Galvan

---

## ¿Qué es thecore-auth?

**thecore-auth** es una librería React que proporciona un sistema de autenticación completo basado en **JWT (JSON Web Tokens)**, integrado con **React Router** y construido siguiendo el patrón arquitectónico **thecore**.

Incluye listo para usar:
- Login / logout con JWT y refresco automático del token
- Context providers para autenticación, loading, alertas, modales, formularios y routing
- Componentes UI (formulario de login, modal, inputs, loaders, alertas)
- Hooks de utilidad para detección de dispositivo, gestión de formularios, IndexedDB y más
- Re-exports de toda la API de React Router, para que la app y el paquete compartan una única copia del router

---

## Métricas de calidad

<!-- Generada por `npm run readme-metrics` en cada version bump: no modificar entre los marcadores. -->
<!-- quality-metrics:start -->
Medidas en la versión 0.0.242.

| Métrica | Resultado |
|---|---|
| Coverage de statements | 100% (1892/1892) |
| Coverage de branches | 100% (1132/1132) |
| Coverage de funciones | 100% (477/477) |
| Coverage de líneas | 100% (1660/1660) |
| Tests | 1904 superados, 0 fallidos, 0 omitidos |
| JavaScript inicial | 179,3 kB minificado, antes de gzip (más 138,9 kB cargados bajo demanda) |
| CSS | 73,0 kB minificado, antes de gzip |
| Provenance | Publicado con [provenance de npm](https://docs.npmjs.com/viewing-package-provenance) |
<!-- quality-metrics:end -->

- La **coverage** se mide sobre `src/`, excluyendo solo unos pocos errores de IndexedDB que requieren un
  navegador real. Cada pull request y cada release deben mantenerse al 100%, o la comprobación falla.
- Los **tests** incluyen los de los scripts del repositorio. El informe de los tests y el resumen de la
  coverage de cada versión se adjuntan a su GitHub Release: ver [Release evidence](#release-evidence).
- El **JavaScript inicial** es la configuración recomendada con sus dependencias, sin React, React DOM ni
  React Router. Para medirlo, ejecuta `npm run size-check` en este repositorio.
- La **provenance** vincula el paquete con el commit y el workflow que lo construyeron. Para comprobarla en tu
  app, ejecuta `npm audit signatures`.

---

## Instalación

### 1. Crear un nuevo proyecto React con Vite

```bash
npm create vite@latest my-app -- --template react
cd my-app
npm install
```

### 2. Instalar thecore-auth

```bash
npm install thecore-auth
```

### 3. Importar el CSS

En tu archivo CSS principal (p. ej. `src/index.css`) añade:

```css
@import url('../node_modules/thecore-auth/dist/thecore-auth.css');
```

O directamente en `src/main.jsx`:

```jsx
import 'thecore-auth/dist/thecore-auth.css';
```

---

## Configuración requerida

Crea el archivo `public/config.json` en tu proyecto. Este archivo se carga en tiempo de ejecución y controla todo el sistema de autenticación:

```json
{
  "baseUri": "https://api.mi-app.com",
  "authenticatedEndpoint": "/auth/login",
  "usersEndpoint": "/auth/me",
  "heartbeatEndpoint": "/auth/refresh",
  "firstPrivatePath": "/dashboard",
  "firstPrivateTitle": "Dashboard",
  "defaultTitle": "Mi App",
  "infiniteSession": false,
  "timeDeducted": 60000,
  "renewTokenFromResponse": false,
  "alertTimeout": 4000,
  "axiosErrors": {
    "unauthorized": "Sesión expirada. Por favor, inicia sesión de nuevo.",
    "notFound": "Recurso no encontrado.",
    "defaultMessage": "Se produjo un error inesperado.",
    "networkError": "No se puede conectar con el servidor. Comprueba la conexión de red e inténtalo de nuevo."
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "accessibleLogin": false,
  "passwordReveal": "never",
  "backendToken": "",
  "isDebug": false,
  "environmentInfoLog": false,
  "isDevelopment": false,
  "hasSessionKey": false,
  "appKey": "mi-app",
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
    { "path": "/perfil", "title": "Perfil" }
  ],
  "configRoutes": []
}
```

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `baseUri` | `string` | URL base de la API backend |
| `authenticatedEndpoint` | `string` | Ruta del endpoint de login |
| `usersEndpoint` | `string` | Endpoint para obtener el usuario autenticado |
| `heartbeatEndpoint` | `string` | Endpoint para refrescar el token JWT |
| `firstPrivatePath` | `string` | Ruta de redirección tras el login exitoso |
| `firstPrivateTitle` | `string` | Título de la primera página privada |
| `infiniteSession` | `boolean` | Si es `true`, la sesión nunca expira |
| `timeDeducted` | `number` | Milisegundos a restar a la expiración del token para el refresco anticipado |
| `trustedOrigins` | `string[]` | Orígenes, además del de `baseUri`, que reciben el token de sesión y pueden renovarlo. Cuando está presente (incluso `[]`), las peticiones a cualquier otro origen salen sin el token y se ignora su header `Token`. Si falta: sin restricción, como antes; **desde 1.0.0 si falta equivale a `[]`**. Las entradas no válidas se ignoran con un warning |
| `renewTokenFromResponse` | `boolean` | Si es `true`, cada respuesta correcta (2xx) que lleve un nuevo token de sesión en el header `Token` sustituye al actual, de modo que la sesión dura mientras el usuario siga usando la app. Si falta o es `false`, está desactivado. Nunca sustituye el backend token; una sesión de fallback con login con credenciales sí se renueva |
| `alertTimeout` | `number` | Duración (ms) de las notificaciones de alerta |
| `axiosErrors` | `object` | Mensajes de error personalizados para 401 (`unauthorized`), 404 (`notFound`) y errores genéricos (`defaultMessage`, que también se muestra cuando la respuesta de un login no abre ninguna sesión). `networkError`, opcional: la alerta de un login que no recibe respuesta del servidor; sin ella el texto es `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.` |
| `clearLoginFormOnError` | `boolean` | Limpia ambos campos del formulario de login (email y contraseña) tras un login fallido. Un login correcto siempre limpia la contraseña |
| `autoLogin` | `boolean` | Habilita el auto-login machine-to-machine |
| `autoLoginCredentialFallback` | `boolean` | Con `autoLogin` activo, un auto-login fallido muestra el formulario de login más un botón para reintentar el auto-login en lugar del fallback del auto-login (por defecto `false`, se ignora cuando `autoLogin` está desactivado) |
| `accessibleLogin` | `boolean` | Activa el login accesible: `Login` con un contraste más marcado, controles más grandes, un overlay más oscuro detrás del spinner y, si `passwordReveal` lo pide, un control para mostrar la contraseña (por defecto `false`). Desde la 1.0.0 está siempre activo y la clave se elimina ([Actualización a la 1.0.0](#actualización-a-la-100)). Una configuración del dispositivo puede establecerla para un solo dispositivo. Las variables CSS que definas siguen prevaleciendo ([detalles](docs/es/pages/Login.md#login-accesible)) |
| `passwordReveal` | `string` | Cómo muestra el login accesible la contraseña escrita; solo se lee con `accessibleLogin: true`. `"never"` (por defecto cuando la clave está ausente): sin control para mostrar la contraseña, recomendado en terminales compartidos. `"timed"`: vuelve a ocultarse tras 10 segundos. `"toggle"`: visible hasta que el usuario la oculta. Cualquier otro valor cuenta como `"never"` y registra un warning ([detalles](docs/es/pages/Login.md#mostrar-la-contraseña)) |
| `backendToken` | `string` | Token usado para el auto-login. **⚠️ Público y sin caducidad:** cualquiera que pueda cargar la app puede leerlo en `config.json`. Déjalo vacío salvo que uses `autoLogin`, limita en el backend lo que autoriza y rótalo ([threat model](docs/es/security/threat-model.md#2-backend-token-público-y-sin-caducidad)) |
| `isDebug` | `boolean` | Habilita el logging de debug en consola |
| `sileoToastEnabled` | `boolean` | Habilita las notificaciones toast Sileo para móvil |
| `sileoToastConfig` | `object` | Opciones Sileo toast: `position`, `options.fill`, `options.duration`, `options.styles` |
| `hasSessionKey` | `boolean` | Genera una clave de sesión única por pestaña del navegador |
| `appKey` | `string` | Prefijo de la app para la clave de sesión |
| `isDevelopment` | `boolean` | Flag de modo de desarrollo |
| `defaultTitle` | `string` | Título predeterminado de la pestaña del navegador |
| `routes` | `array` | Array de `{ path, title }` para la actualización automática del título |
| `configRoutes` | `array` | Rutas adicionales inyectadas por el paquete |
| `tokenLog` | `boolean` | **Obsoleta, se elimina en la 1.0.0.** Sin efecto: el token de sesión y el backend token nunca se escriben en la consola. Con `true`, un warning en consola por carga de página pide eliminar la clave |
| `environmentInfoLog` | `boolean` | Registra en consola cada lectura de `useEnvironmentInfo` (debug); ausente o `false` desactiva el registro |
| `showHeaderButton` | `boolean` | **Obsoleta, se elimina en la 1.0.0.** Muestra el botón de retroceso del `Header` obsoleto fuera de `home/:id`. Cuando la clave está en la configuración efectiva, un warning en consola por carga de página pide gestionarla en tu app host (con `AppHeader`, pasa `showBack`) |
| `useCustomLoginTimeout` | `boolean` | Habilita un timeout personalizado para la petición de login |
| `customLoginTimeout` | `number` | Timeout (ms) para el login cuando `useCustomLoginTimeout` es `true` |
| `stopLoaderOnFinish` | `boolean` | Oculta el loader global al terminar un login, salvo que `useCustomLoginTimeout` sea `true`. Un login fallido lo oculta siempre |
| `timerInfiniteSession` | `string` | Cadena tipo cron para la planificación del heartbeat en sesión infinita |
| `customDeviceType` | `string` | Sobreescribe el tipo de dispositivo detectado (`'mobile'`, `'tablet'`, `'desktop'`) |
| `pwa` | `object` | Config del prompt de instalación PWA: `enabled`, `promptOnLoad`, `customPrompt` |

---

## Inicio rápido — Configuración completa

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

// Tus páginas privadas
import Dashboard from './pages/Dashboard';

// Define tus rutas privadas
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

## Context Providers y Hooks

### ConfigProvider / useConfig

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/contexts/ConfigProvider.md)

Carga y expone la configuración runtime de `config.json`. También proporciona utilidades para IndexedDB y el helper de fecha actual.

```jsx
import { useConfig } from 'thecore-auth';

function MiComponente() {
  const { config, version, setCurrentDate, getDataIndexedDB } = useConfig();

  return <p>API base: {config.baseUri}</p>;
}
```

**Valores devueltos:**

| Nombre | Tipo | Descripción |
|--------|------|-------------|
| `config` | `object` | Todos los valores de `config.json` |
| `version` | `string` | Versión del paquete |
| `setCurrentDate()` | `function` | Devuelve la fecha actual como `dd/mm/yyyy hh:mm:ss` |
| `openIndexedDB(db, store)` | `function` | Abre una conexión IndexedDB |
| `getDataIndexedDB(db, store, key)` | `function` | Lee un valor de IndexedDB |
| `setDataIndexedDB(db, store, data)` | `function` | Escribe un valor en IndexedDB |
| `generateUniqueId(db, store)` | `function` | Genera un ID numérico único |
| `setDataWithAutoId(db, store, data)` | `function` | Guarda datos con un ID auto-generado |
| `activity` | `object` | Información de actividad del usuario (visibilidad, foco) |
| `sessionKey` | `string \| undefined` | Clave de sesión única (si `hasSessionKey: true`) |
| `deviceConfig` | `object \| null` | La configuración del dispositivo almacenada en este dispositivo, o `null` |
| `saveDeviceConfig(input)` | `function` | Almacena una configuración del dispositivo (objeto, cadena JSON o `File` seleccionado) y la aplica al instante |
| `clearDeviceConfig()` | `function` | Elimina la configuración del dispositivo y vuelve al `config.json` del bundle |

**Configuración del dispositivo (opcional).** Una app host puede permitir que cada dispositivo use su propio `config.json`: pasa a `saveDeviceConfig` el archivo que elige el usuario (por ejemplo desde `ConfigFileReaderAllBrowser`). Sus claves sustituyen a las mismas claves del `/config.json` del bundle; las demás conservan el valor del bundle. Se almacena en IndexedDB y se vuelve a aplicar en cada arranque; con una configuración del dispositivo almacenada, la app arranca incluso cuando falta `/config.json`. Pide el archivo antes del login: guardar no afecta a la sesión en curso. Consulta la [referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/contexts/ConfigProvider.md#configuración-del-dispositivo).

---

### AuthProvider / useAuth

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/contexts/AuthProvider.md)

Gestiona el estado de autenticación JWT, el refresco del token y las operaciones de login/logout.

```jsx
import { useAuth } from 'thecore-auth';

function Header() {
  const { isAuthenticated, logout } = useAuth();

  return isAuthenticated
    ? <button onClick={logout}>Cerrar sesión</button>
    : <p>No autenticado</p>;
}
```

**Valores devueltos:**

| Nombre | Tipo | Descripción |
|--------|------|-------------|
| `isAuthenticated` | `boolean \| null` | Estado de autenticación (`null` = cargando) |
| `autoLoginError` | `Error \| null` | Se establece cuando el auto-login falla |
| `retryAutoLogin()` | `function` | Ejecuta el auto-login de nuevo sin recargar la página, tras un fallo |
| `isCredentialLogin` | `boolean` | Con `autoLoginCredentialFallback`, `true` tras un login mediante el formulario, hasta el siguiente reintento de auto-login |
| `login(e?, formData)` | `function` | Envía las credenciales de login |
| `logout()` | `function` | Limpia la sesión y redirige al login |
| `createAxiosInstances(...)` | `function` | Crea una instancia axios con token Bearer |
| `fetchHeartbeat()` | `function` | Refresca manualmente el token JWT |
| `getTokenExpiry(token?)` | `function` | Obtiene los ms restantes antes de que expire el token |
| `checkTokenValidity(token)` | `function` | Devuelve `true` si el token sigue siendo válido |
| `timeoutToken` | `number` | Ms hasta el próximo refresco del token |
| `sessionTimeout` | `number` | Ms hasta que expire la sesión |

**Renovación del token desde la respuesta** (`renewTokenFromResponse: true`): cada respuesta 2xx de una instancia creada por `createAxiosInstances` que lleve un nuevo token de sesión en el header `Token` sustituye al token actual, y el logout de la sesión a punto de expirar pasa a la expiración del nuevo token. Las respuestas se ignoran cuando la credencial almacenada no es un token de sesión válido (ninguno todavía, expirado o no válido, o el backend token de una instalación con autologin, que nunca se sustituye; una sesión de fallback con login con credenciales sí se renueva), y cuando el header contiene el token actual o no es un JWT con un `exp` futuro. El backend debe exponer el header mediante CORS (`Access-Control-Expose-Headers: Token`); de lo contrario el navegador lo oculta y no se renueva nada. Las instancias creadas directamente con `fetchAxiosConfig` solo renuevan si pasas `{ config: useConfig(), onTokenRenewed }` como quinto argumento ([referencia](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/utils/fetchAxiosConfig.md)).

**Orígenes de confianza** (`trustedOrigins` en `config.json`): añade la clave para restringir adónde envía el token de sesión una instancia creada por `createAxiosInstances`. Los orígenes de confianza son el origen de `baseUri` más los orígenes que listes; los orígenes se comparan por esquema, host y puerto, y las URLs relativas cuentan como el origen de `baseUri`. Una petición a cualquier otro origen sale sin `Authorization` (no se bloquea), y con `renewTokenFromResponse: true` un nuevo token se adopta solo de una respuesta de un origen de confianza. `"trustedOrigins": []` confía solo en `baseUri`; lista un segundo backend al que llames con la misma instancia, por ejemplo `"trustedOrigins": ["https://reports.example.com"]`. Una entrada que no sea un origen válido se ignora con un warning en consola. Sin la clave la instancia se comporta como antes: envía el token a todos los orígenes y adopta un token renovado de cualquier respuesta 2xx, por lo que úsala solo hacia backends de confianza y un simple `axios.create()` (del re-export de `axios`) para URLs de terceros. **Desde 1.0.0 un `trustedOrigins` ausente equivale a `[]`**: añade la clave ahora, listando cada otro backend al que llames con la instancia. Las instancias creadas directamente con `fetchAxiosConfig` siguen la misma regla.

**Textos de error de axios desde código** (prop `getAxiosErrorMessage`): pasa una función a `AuthProvider` para decidir el texto de cada alerta de error de axios, por ejemplo desde tu capa de i18n. Recibe el estado y el error completo de axios (los códigos de error del cuerpo son accesibles) y se ejecuta en el momento de la alerta, de modo que un cambio de idioma se refleja en la siguiente alerta. Se aplica también a las peticiones del propio paquete (login, heartbeat, autologin).

```jsx
<AuthProvider
  getAxiosErrorMessage={(status, error) => {
    if (status === 401) return t('errors.sessionExpired');
    if (error.response?.data?.code) return t(`errors.${error.response.data.code}`);
    return undefined;
  }}
>
```

| Valor devuelto | Alerta |
|---|---|
| Cadena no vacía | Se muestra tal cual, sin el sufijo del estado |
| `undefined` | El texto de `config.json` (`axiosErrors.unauthorized` / `notFound` / `defaultMessage`) |
| `null` o `''` | Ninguna alerta; `onUnauthorized` / `onNotFound` / `onGenericError` se ejecutan igualmente |

La función no se llama para un login que no recibe respuesta, porque no hay estado: esa alerta muestra `axiosErrors.networkError`.

Sin la prop, las alertas no cambian. Las instancias creadas directamente con `fetchAxiosConfig` reciben la misma función como `{ config: useConfig(), getErrorMessage }` en su quinto argumento.

**Configuración del dispositivo y peticiones**: cada instancia creada por `createAxiosInstances`, y las peticiones del propio `AuthProvider` (login, heartbeat), usan la configuración efectiva, así que una configuración del dispositivo que establece `baseUri`, `axiosErrors` o `trustedOrigins` se aplica a ellas, y una configuración del dispositivo sola basta para iniciar sesión. Las instancias creadas directamente con `fetchAxiosConfig` leen solo el `/config.json` del bundle, salvo que pases `{ config: useConfig() }` en su quinto argumento; **desde 1.0.0 esa config es obligatoria** ([referencia](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/utils/fetchAxiosConfig.md)).

**Texto de la alerta de sesión expirada desde código** (prop `getSessionExpiredMessage`): pasa una función a `AuthProvider` para decidir el texto de la alerta de sesión expirada, por ejemplo para que coincida con tu texto del 401. Cubre toda sesión que termina por haber expirado: una sesión a punto de expirar cuyo token de sesión se agota (`infiniteSession: false`), un token de sesión almacenado que ya ha expirado al recargar la página (en ambos modos de sesión) y un heartbeat que renueva una sesión infinita sin devolver un token de sesión. No recibe argumentos y se ejecuta en el momento de la alerta, de modo que un cambio de idioma se refleja en la siguiente alerta.

```jsx
<AuthProvider getSessionExpiredMessage={() => t('errors.sessionExpired')}>
```

| Valor devuelto | Alerta |
|---|---|
| Cadena no vacía | Se muestra tal cual |
| `undefined` | El texto por defecto, `Sessione scaduta` |
| `null` o `''` | Ninguna alerta; el logout se produce igualmente |

Sin la prop, la alerta no cambia. La alerta de token no válido (`Token non valido`) no se ve afectada.

---

### LoadingProvider / useLoading

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/contexts/LoadingProvider.md)

Pantalla de carga global sobre toda la aplicación: con `PackageRoutes` el [logo de la página de login](#loading--loadingcomponent--loader--logoloader), con tus propias rutas un spinner.

```jsx
import { useLoading } from 'thecore-auth';

function BotonGuardar() {
  const { setIsLoading } = useLoading();

  const handleSave = async () => {
    setIsLoading(true);
    await guardarDatos();
    setIsLoading(false);
  };

  return <button onClick={handleSave}>Guardar</button>;
}
```

**Valores devueltos:**

| Nombre | Tipo | Descripción |
|--------|------|-------------|
| `isLoading` | `boolean` | Estado actual de carga |
| `setIsLoading(bool)` | `function` | Muestra u oculta la pantalla de carga |
| `showLoadingFor(ms?, props?)` | `function` | Muestra la pantalla de carga durante una duración fija |
| `loadingProps` | `object` | Props del spinner, que también se establecen con el segundo argumento de `showLoadingFor`; el loader por defecto de `PackageRoutes` las ignora |

---

### AlertProvider / useAlert

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/contexts/AlertProvider.md)

Muestra notificaciones in-app de tipo `danger`, `info`, `success` o `warning`.

```jsx
import { useAlert } from 'thecore-auth';

function FormularioEnvio() {
  const { activeAlert } = useAlert();

  const handleSubmit = async () => {
    try {
      await enviarDatos();
      activeAlert('success', '¡Datos guardados correctamente!');
    } catch {
      activeAlert('danger', 'Algo salió mal.');
    }
  };

  return <button onClick={handleSubmit}>Enviar</button>;
}
```

**Valores devueltos:**

| Nombre | Tipo | Descripción |
|--------|------|-------------|
| `showAlert` | `boolean` | Indica si la alerta está visible |
| `typeAlert` | `string` | Tipo de alerta (`danger`, `info`, `success`, `warning`) |
| `messageAlert` | `string` | Texto del mensaje de alerta |
| `activeAlert(type, message)` | `function` | Muestra una alerta |
| `closeAlert()` | `function` | Cierra la alerta actual |

La alerta la dibuja `DefaultLayout`, que `PackageRoutes` monta por ti. Si tu app declara sus propias rutas, consulta [Uso de rutas propias](#uso-de-rutas-propias).

---

### ModalProvider / useModal

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/contexts/ModalProvider.md)

Sistema de modales centralizado con soporte para los tipos `submit`, `delete` y `custom`.

```jsx
import { useModal } from 'thecore-auth';

function ListaUsuarios() {
  const { openModal, closeModal } = useModal();

  const handleEliminar = (usuario) => {
    openModal({
      type: 'delete',
      title: 'Eliminar usuario',
      item: usuario,
      onConfirm: async () => {
        await eliminarUsuario(usuario.id);
        closeModal();
      }
    });
  };

  return <button onClick={() => handleEliminar(usuario)}>Eliminar</button>;
}
```

**Opciones de `openModal`:**

| Propiedad | Tipo | Descripción |
|-----------|------|-------------|
| `type` | `'submit' \| 'delete' \| 'custom'` | Tipo de comportamiento del modal |
| `title` | `string` | Título de la cabecera del modal |
| `component` | `ReactNode` | Contenido a renderizar dentro del modal |
| `modalData` | `object` | Datos iniciales del formulario |
| `onConfirm` | `function` | Callback de confirmación |
| `onCancel` | `function` | Callback de cancelación |
| `formId` | `string` | ID del formulario dentro del modal |
| `item` | `any` | Entidad sobre la que actúa el modal |
| `style` | `object` | Estilos personalizados |

---

### LoginFormProvider / useLoginForm

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/contexts/LoginFormProvider.md)

Gestiona el estado y las opciones de personalización del formulario de login.

```jsx
import { LoginFormProvider } from 'thecore-auth';

<LoginFormProvider
  title="Iniciar sesión"
  label="Dirección de email"
  buttonText="Entrar"
>
  {/* children */}
</LoginFormProvider>
```

**Props del provider** (todas opcionales; cada una establece solo el valor inicial, cámbialo después con los setters de `useLoginForm`):

| Prop | Tipo | Default | Descripción |
|------|------|---------|-------------|
| `title` | `string` | `'Accedi'` | Título de la tarjeta del formulario |
| `label` | `string` | `'Email'` | Etiqueta del campo email |
| `type` | `string` | `'email'` | Tipo de input del campo email |
| `placeholder` | `string` | `'example@example.it'` | Placeholder del campo email |
| `buttonText` | `string` | `'Accedi'` | Texto del botón de envío |
| `styleCardForm` | `string` | — | Clases añadidas a la tarjeta |
| `styleContainerLogo` | `string` | — | Clases añadidas al contenedor del logo |
| `styleLogo` | `string` | — | Clases añadidas al logo |
| `overrideStyle` | `object` | `{}` | Cadenas de clases por slot que sustituyen a las predeterminadas |
| `customVersion` | `string` | `null` | Versión mostrada en lugar de la versión de la app |

El logo se pasa a la prop `Logo` de la página. `Login` debe montarse dentro de `LoginFormProvider`.

---

### RouteProvider / useRoutesInjection

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/contexts/RouteProvider.md)

Registra las rutas públicas y privadas para ser renderizadas por `PackageRoutes`.

```jsx
import { RouteProvider } from 'thecore-auth';

const privateRoutes = [
  { path: '/perfil', element: <PaginaPerfil /> },
  { path: '/configuracion', element: <PaginaConfiguracion /> }
];

const publicRoutes = [
  { path: '/acerca-de', element: <PaginaAcercaDe /> }
];

<RouteProvider privateRoutes={privateRoutes} publicRoutes={publicRoutes}>
  <PackageRoutes firstPrivateElement={<Dashboard />} />
</RouteProvider>
```

---

## Componentes

### PackageRoutes

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/routing/PackageRoutes.md)

El componente de routing principal. Renderiza las rutas públicas, la página de login y envuelve las rutas privadas con guards de autenticación.

```jsx
<PackageRoutes
  firstPrivateElement={<Dashboard />}
  globalLayout={MiLayout}
  headerComponent={MiHeader}
  footerComponent={MiFooter}
  showHeaderOnLogin={false}
  showFooterOnLogin={false}
  headerExcludedRoutes={['/configuracion']}
  footerExcludedRoutes={[]}
/>
```

| Prop | Tipo | Descripción |
|------|------|-------------|
| `firstPrivateElement` | `ReactNode` | Componente para la primera ruta privada |
| `loginProps` | `object` | Props para la página de login: sus [opciones visuales](#login) y `AutoLoginFallback` |
| `loaderProps` | `object` | Colores y texto de la [pantalla de carga](#loading--loadingcomponent--loader--logoloader), que muestra `logoImg`: `gradients`, `spinnerColor`, `text` |
| `globalLayout` | `ReactNode` | Componente wrapper de layout personalizado |
| `headerComponent` | `ReactNode` | Componente header |
| `footerComponent` | `ReactNode` | Componente footer |
| `showHeaderOnLogin` | `boolean` | Muestra el header en la página de login |
| `showFooterOnLogin` | `boolean` | Muestra el footer en la página de login |
| `headerExcludedRoutes` | `string[]` | Rutas donde el header está oculto |
| `footerExcludedRoutes` | `string[]` | Rutas donde el footer está oculto |
| `privateProvider` | `ReactNode` | Provider adicional que envuelve las rutas privadas |
| `customProvider` | `ReactNode` | Provider adicional que envuelve todas las rutas |
| `promptComponent` | `ReactNode` | Componente de prompt de navegación |

---

### Login

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/pages/Login.md)

Página de login pre-construida. Usada automáticamente por `PackageRoutes` en la ruta `/`.

Unas props opcionales cambian su aspecto; sin ellas la página se queda como está. Pásalas a `Login`, o a `PackageRoutes` mediante `loginProps`:

```jsx
<PackageRoutes
  logoImg={MyLogo}
  loginProps={{ backgroundSrc: '/images/warehouse.jpg', cardVariant: 'glass', cardPosition: 'right' }}
/>
```

| Prop | Tipo | Default | Descripción |
|------|------|---------|-------------|
| `backgroundSrc` | `string` | la variable CSS `--bg-image` | URL de la imagen de fondo |
| `backgroundOpacity` | `number` | `0.5` | Opacidad de toda la capa de fondo (de 0 a 1) |
| `backgroundColor` | `string` | `#f1f1f1` | Color CSS detrás de la imagen |
| `cardVariant` | `'solid' \| 'glass'` | `'solid'` | Aspecto de la tarjeta |
| `cardPosition` | `'center' \| 'left' \| 'right'` | `'center'` | Posición horizontal de la tarjeta |
| `logoPosition` | `'left' \| 'top'` | `'left'` | Posición del logo, solo en pantallas de al menos 640px de ancho |
| `showDivider` | `boolean` | `false` | Línea entre el logo y el formulario cuando están uno al lado del otro |
| `animateEntrance` | `boolean` | `false` | Anima la tarjeta al abrir la página; nunca con movimiento reducido |

---

### SmartLogin

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/pages/SmartLogin.md)

**`SmartLogin` está obsoleto**: usa [`Login`](#login), que tiene las mismas opciones visuales. Renderiza `Login` con sus props antiguas traducidas, registra un warning en consola por carga de página y se elimina en la 1.0.0.

---

### LoginForm

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/LoginForm.md)

Interfaz del formulario de login basada en `LoginFormProvider`. Puede usarse de forma independiente dentro de un layout personalizado.

```jsx
import { LoginForm } from 'thecore-auth';

<LoginForm />
```

---

### DefaultLayout

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/layouts/DefaultLayout.md)

Wrapper de layout que renderiza `Loading`, `Alert`, `Modal` y una capa opcional de toasts junto al contenido de la página. La capa de toasts se monta una vez que la librería de toasts se ha cargado bajo demanda: al arrancar cuando `sileoToastEnabled` es `true`, y en caso contrario con el primer toast mostrado mediante `useToast`.

```jsx
import { DefaultLayout } from 'thecore-auth';

<DefaultLayout
  headerComponent={<MiHeader />}
  footerComponent={<MiFooter />}
  isMain={true}
/>
```

#### Uso de rutas propias

`PackageRoutes` envuelve cada ruta en `DefaultLayout`, y `DefaultLayout` es el único componente que dibuja las alertas, el overlay de carga, el modal y los toasts móviles. Si tu app declara sus propias rutas en lugar de montar `PackageRoutes`, `activeAlert` sigue actualizando el estado de la alerta, pero no aparece nada en pantalla: esto incluye las alertas que thecore-auth muestra por sí mismo (401, sesión expirada, errores de axios).

**Recomendado:** usa `DefaultLayout` como ruta de layout alrededor de tus rutas. Renderiza la página mediante `<Outlet />` y aporta las cuatro piezas:

```jsx
import { Routes, Route, DefaultLayout } from 'thecore-auth';

<Routes>
  <Route element={<DefaultLayout headerComponent={<MyHeader />} />}>
    <Route path="/" element={<MyLogin />} />
    <Route path="/packages" element={<Packages />} />
  </Route>
</Routes>
```

Necesita el router y `ConfigProvider`, `LoadingProvider`, `AlertProvider` y `ModalProvider` por encima, como en el [Inicio rápido](#srcmainjsx).

**Alternativa:** monta tú mismo las piezas, una sola vez, cerca de la raíz de tu layout:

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

Solo se exportan `Alert` y `Loading`: el modal abierto con `useModal()` y los toasts de Sileo que sustituyen a la alerta en móvil y tablet (`sileoToastEnabled: true`) los dibuja únicamente `DefaultLayout`. Si los necesitas, usa la configuración recomendada.

---

### AppHeader / Header

[→ AppHeader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/AppHeader.md) | [Header](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/SpotRfidHeader.md)

Barra superior con tu logo, el título de la página y botones opcionales de logout y retroceso, gestionada mediante props.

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

En una sesión con backend token (autologin, sin login con credenciales) el botón de logout nunca aparece, diga lo que diga `showLogout`. El header se oculta mientras la app está cargando.

**`Header` está obsoleto**: usa `AppHeader`. `Header` conserva el logo MyTrack y sus reglas, registra un warning en consola por carga de página y se elimina en la 1.0.0.

---

### Input / InputLabel

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/Input.md) | [InputLabel](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/InputLabel.md)

Componentes básicos de input y label para formularios.

```jsx
import { Input, InputLabel } from 'thecore-auth';

<InputLabel label="Nombre" labelId="nombre" />
<Input
  inputId="nombre"
  inputType="text"
  inputValue={nombre}
  inputChange={(e) => setNombre(e.target.value)}
  inputPlaceholder="Introduce tu nombre"
/>
```

---

### InputDate / InputStartEndDate

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/InputDate.md) | [InputStartEndDate](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/InputStartEndDate.md)

Componentes de selector de fecha y selector de rango de fechas.

```jsx
import { InputDate, InputStartEndDate } from 'thecore-auth';

// Fecha única
<InputDate
  id="fecha"
  name="fecha"
  value={fecha}
  onChange={(e) => setFecha(e.target.value)}
  title="Seleccionar fecha"
/>

// Rango de fechas
<InputStartEndDate
  startId="inicio"
  endId="fin"
  startValue={fechaInicio}
  endValue={fechaFin}
  onChange={handleChange}
  startTitle="Desde"
  endTitle="Hasta"
/>
```

---

### FileDropzone

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/FileDropzone.md)

Área de carga de archivos con arrastrar y soltar.

```jsx
import { FileDropzone } from 'thecore-auth';

<FileDropzone
  id="upload"
  onFilesSelect={(files) => console.log(files)}
/>
```

---

### SwitchRadio

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/SwitchRadio.md)

Toggle switch (controlado o no controlado).

```jsx
import { SwitchRadio } from 'thecore-auth';

<SwitchRadio value={activo} onChange={(val) => setActivo(val)} aria-label="Notificaciones" />
```

---

### RangeCard

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/RangeCard.md)

Una card con título, un slider de tipo range que muestra su valor sobre el cursor y un botón guardar (controlada).

```jsx
import { RangeCard } from 'thecore-auth';

<RangeCard
  title="Brillo"
  min={0}
  max={100}
  step={5}
  value={brillo}
  onChange={setBrillo}
  onSave={(value) => guardarBrillo(value)}
  saveLabel="Guardar"
  show
/>
```

---

### SingleSelect / MultiSelect

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/SingleSelect.md) | [MultiSelect](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/MultiSelect.md)

Componentes de selección desplegable.

```jsx
import { SingleSelect, MultiSelect } from 'thecore-auth';

// Selección única
<SingleSelect
  options={[{ label: 'España', value: 'ES' }, { label: 'Francia', value: 'FR' }]}
  value={seleccionado}
  onChange={setSeleccionado}
/>

// Selección múltiple
<MultiSelect
  label="Países"
  items={paises}
  value={paisesSeleccionados}
  displayKey="label"
  valueKey="value"
  idKey="id"
  updateFilter={setPaisesSeleccionados}
/>
```

---

### Loading / LoadingComponent / Loader / LogoLoader

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/Loading.md) | [LoadingComponent](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/LoadingComponent.md) | [Loader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/Loader.md) | [LogoLoader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/LogoLoader.md)

Componentes para estados de carga. `Loading` y `LoadingComponent` muestran "Caricamento..." salvo que definas otro texto, y los lectores de pantalla los anuncian. `Loader` muestra un logo dentro de un anillo giratorio: también se anuncia, permanece visible mientras se ejecuta el autologin, se ajusta a pantallas estrechas y bajas salvo que definas `containerSize`, y con el movimiento reducido activado el anillo permanece quieto y el logo pulsa lentamente.

```jsx
import { Loader } from 'thecore-auth';

<Loader
  Logo={MiLogo}
  spinnerColor="#3b82f6"
  containerSize="h-80 w-80"
/>
```

Con `PackageRoutes`, toda carga a pantalla completa (login y autologin incluidos) muestra `Loader` con el logo de la página de login, sin que haya que pasar nada. `loaderProps` cambia `gradients`, `spinnerColor` y `text` (ninguno por defecto): los colores por defecto siguen el icono del paquete. Las loading props configuran el spinner y aquí se ignoran. Un `defaultComponent` de `LoadingProvider` sustituye el loader, por ejemplo para [conservar el spinner](docs/es/routing/PackageRoutes.md#conservar-el-spinner). Con tus propias rutas se mantiene el spinner.

```jsx
<PackageRoutes
  logoImg={Logo}
  loaderProps={{ spinnerColor: '#60A5FA', gradients: ['bg-gradient-to-br from-blue-500 via-blue-400 to-blue-200'] }}
/>
```

---

### ConfigFileReaderAllBrowser / ConfigFileReader

[→ ConfigFileReaderAllBrowser](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/ConfigFileReaderAllBrowser.md) | [ConfigFileReader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/ConfigFileReader.md)

Pide al usuario un archivo `config.json`, por ejemplo la [configuración del dispositivo](#configprovider--useconfig). `title`, `iosHint` y `buttonLabel` sustituyen a los textos italianos por defecto, así que el componente funciona en cualquier idioma.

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

**`ConfigFileReader` está obsoleto**: usa `ConfigFileReaderAllBrowser`. Registra un warning en consola por cada carga de página y se elimina en la 1.0.0.

---

### Alert

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/components/Alert.md)

Banner de notificación controlado por `AlertProvider`. `DefaultLayout` lo renderiza cuando se llama a `activeAlert`; con tus propias rutas, consulta [Uso de rutas propias](#uso-de-rutas-propias).

---

### AuthPage / AuthAdmin

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/middlewares/AuthPage.md) | [AuthAdmin](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/middlewares/AuthAdmin.md)

Guards de ruta para autenticación y roles de administrador.

```jsx
import { AuthPage, AuthAdmin } from 'thecore-auth';

// En tus rutas:
{ path: '/dashboard', element: <AuthPage><Dashboard /></AuthPage> }
{ path: '/admin', element: <AuthAdmin><PanelAdmin /></AuthAdmin> }
```

---

## Hooks

### useStorage

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useStorage.md)

Estado sincronizado con `localStorage`.

```jsx
import { useStorage } from 'thecore-auth';

const [tema, setTema, eliminarTema] = useStorage('light', 'app-tema');
```

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `initialValue` | `any` | Valor por defecto si la clave no existe en el storage |
| `itemKey` | `string` | Clave de localStorage |

Devuelve `[state, setState, remove]`.

---

### useAuthStorage

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useAuthStorage.md)

Gestiona `accessToken` y `user` en localStorage. Cada llamador comparte la misma copia: un login, una renovación, un logout o un 401 llegan a todos los componentes montados a la vez.

```jsx
import { useAuthStorage } from 'thecore-auth';

const { token, user, setToken, setUser, storageLogout } = useAuthStorage();
```

---

### useIndexedDB

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useIndexedDB.md)

Operaciones CRUD completas sobre un object store de IndexedDB.

```jsx
import { useIndexedDB } from 'thecore-auth';

const db = useIndexedDB('miBaseDeDatos', 'miStore');

await db.set({ id: 1, nombre: 'Elemento' });
const elemento = await db.get(1);
await db.remove(1);
```

| Método | Descripción |
|--------|-------------|
| `get(key)` | Lee un registro por clave |
| `getAll()` | Lee todos los registros |
| `set(data)` | Escribe un registro |
| `setWithAutoId(data)` | Escribe con ID auto-generado |
| `remove(id)` | Elimina un registro por ID |
| `clear()` | Elimina todos los registros |
| `isReady` | `boolean` — el DB está listo para usar |

---

### useForm

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useForm.md)

Gestión del estado del formulario con soporte de carga de archivos.

```jsx
import { useForm } from 'thecore-auth';

const { values, handleChange, files, addFiles, resetForm } = useForm({
  nombre: '',
  email: ''
});

<input
  value={values.nombre}
  onChange={(e) => handleChange('nombre', e.target.value)}
/>
```

| Valor devuelto | Tipo | Descripción |
|----------------|------|-------------|
| `values` | `object` | Valores actuales del formulario |
| `handleChange(field, value)` | `function` | Actualiza el valor de un campo |
| `files` | `object` | Inputs de archivo por nombre de campo |
| `previews` | `object` | URLs de previsualización para archivos de imagen |
| `addFiles(field, fileList)` | `function` | Añade archivos a un campo |
| `replaceFiles(field, fileList)` | `function` | Reemplaza los archivos de un campo |
| `removeFile(field, index)` | `function` | Elimina un archivo por índice |
| `setValues` | `function` | Sobreescribe todo el estado del formulario |
| `resetForm()` | `function` | Restablece los valores iniciales |

---

### useDevice

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useDevice.md)

Detecta el tipo de dispositivo, sistema operativo y navegador del usuario.

```jsx
import { useDevice } from 'thecore-auth';

const { isMobile, isDesktop, os, browser } = useDevice();
```

| Valor devuelto | Tipo | Descripción |
|----------------|------|-------------|
| `type` | `string` | `'mobile'`, `'tablet'` o `'desktop'`, o el otro tipo de dispositivo del parser (`'smarttv'`, `'console'`, `'wearable'`, `'xr'`, `'embedded'`) |
| `os` | `string` | Nombre del sistema operativo |
| `browser` | `string` | Nombre del navegador |
| `vendor` | `string` | Fabricante del dispositivo |
| `model` | `string` | Modelo del dispositivo |
| `isMobile` | `boolean` | — |
| `isTablet` | `boolean` | — |
| `isDesktop` | `boolean` | `true` cuando no es ni móvil ni tablet (incluidos smart TVs, consolas, etc.) |
| `isIPhone` | `boolean` | — |
| `isIPad` | `boolean` | — |
| `isAndroid` | `boolean` | — |

---

### useEnvironmentInfo

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useEnvironmentInfo.md)

Lee señales del navegador/dispositivo que no requieren un aviso de permiso (hardware, configuración regional, conectividad, preferencias de media-query, estimación de almacenamiento). Cada lectura se registra en consola solo cuando `environmentInfoLog` es `true` en `config.json`; si falta la clave o es `false`, el hook sigue funcionando con normalidad y simplemente permanece en silencio.

```jsx
import { useEnvironmentInfo } from 'thecore-auth';

const { hardwareConcurrency, language, isOnline, connection, capabilities } = useEnvironmentInfo();
```

| Valor devuelto | Tipo | Descripción |
|----------------|------|-------------|
| `hardwareConcurrency`, `deviceMemory`, `maxTouchPoints`, `cookieEnabled`, `screen`, `userAgentData` | — | Valores estáticos, calculados una sola vez |
| `capabilities` | `object` | Flags de presencia: `bluetooth`, `usb`, `serial`, `hid`, `wakeLock`, `share`, `clipboard`, `serviceWorker`, `gpu`, `gamepads`, `geolocation`, `permissions`, `xr` |
| `language`, `languages`, `timeZone`, `locale` | — | Releídos en `languagechange` |
| `devicePixelRatio` | `number` | Releído en `resize` |
| `orientation` | `object` | Releído en `screen.orientation` `change` |
| `isOnline` | `boolean` | Releído en `online`/`offline` |
| `connection` | `object \| undefined` | Snapshot de `navigator.connection`, releído en su evento `change` |
| `prefersColorSchemeDark`, `prefersReducedMotion`, `prefersContrastMore`, `forcedColorsActive`, `prefersReducedData`, `isStandalonePwa` | `boolean` | Preferencias de media-query, cada una reactiva de forma independiente |
| `storageUsage`, `storageQuota`, `refreshStorageEstimate` | — | `navigator.storage.estimate()`, leído una vez al montar; llamar a `refreshStorageEstimate()` para releer |

---

### useOrientation

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useOrientation.md)

Detecta la orientación portrait o landscape.

```jsx
import { useOrientation } from 'thecore-auth';

const orientacion = useOrientation(); // 'portrait' | 'landscape'
```

---

### useViewportHeight

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useViewportHeight.md)

Lee la altura real del viewport y la expone como variable CSS `--vh`.

```jsx
import { useViewportHeight } from 'thecore-auth';

const { height, vh } = useViewportHeight({ getValues: true });
```

---

### useSafeArea

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useSafeArea.md)

Añade la clase `with-safe-area` al `<body>` en dispositivos con notch o safe area (iPhone X+, etc.).

```jsx
import { useSafeArea } from 'thecore-auth';

useSafeArea(['/login']); // excluye estas rutas
```

---

### useClickOutside

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useClickOutside.md)

Ejecuta un callback cuando el usuario hace clic fuera de un elemento referenciado.

```jsx
import { useClickOutside } from 'thecore-auth';
import { useRef } from 'react';

const ref = useRef();
useClickOutside(ref, () => setAbierto(false));

<div ref={ref}>...</div>
```

---

### UsePageTitle

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/UsePageTitle.md)

Actualiza `document.title` automáticamente en función de la ruta actual.

```jsx
import { UsePageTitle } from 'thecore-auth';

// Dentro de tu componente de layout:
UsePageTitle(rutas, 'Mi App');
```

---

### useToast

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/hooks/useToast.md)

Notificaciones toast optimizadas para móvil a través de la librería Sileo.

```jsx
import { useToast } from 'thecore-auth';

const toast = useToast();

toast.success('¡Guardado!', 'Tus cambios han sido guardados.');
toast.error('Error', 'Algo salió mal.');
toast.info('Aviso', 'Por favor revisa el formulario.');
toast.warning('Advertencia', 'Esta acción no se puede deshacer.');

// Toast con promesa
toast.promise(fetchData(), {
  loading: 'Cargando...',
  success: '¡Listo!',
  error: 'Fallido'
});
```

Los toasts se cargan bajo demanda: la librería Sileo se descarga en un chunk propio con el primer toast (o al arrancar cuando `sileoToastEnabled` es `true`), por lo que no forma parte del JavaScript inicial de tu app. Si tu app es una PWA, asegúrate de que tu service worker precachee ese chunk como cualquier otro (`vite-plugin-pwa` lo hace por defecto). Si el chunk no puede cargarse, el toast se descarta con un único `console.warn` y el siguiente toast vuelve a intentarlo; `promise` se resuelve de todos modos con el resultado original.

---

## Funciones de utilidad

### Utilidades de fecha

[→ Referencia completa](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/utils/dateUtils.md) | [fetchAxiosConfig](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/utils/fetchAxiosConfig.md)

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
setTime(new Date(), 9, 0, 0);            // Date a las 09:00:00
subtractDays(new Date(), 7);              // Hace 7 días
parseUtcToLocal('2025-01-15T12:00:00Z'); // Date que marca las 12:00 locales (hora del reloj UTC)
```

---

## Dependencias compartidas e internas

thecore-auth divide sus dependencias en dos tipos ([ADR 0004](docs/en/adr/0004-shared-dependencies-are-peer-dependencies.md)):

- **Compartidas**: la app host y thecore-auth deben usar una **única copia**, porque el paquete lleva un contexto o un estado de React que tiene que ser único. Las dependencias compartidas son `peerDependencies`. npm ≥ 7 las instala automáticamente, y una app host con otra major falla en `npm install` (ERESOLVE) en lugar de en tiempo de ejecución.
- **Internas**: thecore-auth las usa para su propio trabajo. Una segunda copia solo cuesta peso. Son `dependencies` normales.

| Dependencia | Tipo | Re-exportada por thecore-auth | Qué hace la app host |
|---|---|---|---|
| `react`, `react-dom` | Compartida (peer, `^19`) | `ReactDOM` (export por defecto de `react-dom`) | Las declara, como toda app React |
| `react-router-dom` | Compartida (peer, `^7.18.5`) | **Toda la API** (`BrowserRouter`, `Navigate`, `useSearchParams`, …) | Importa el router desde `thecore-auth`; **no** añade `react-router-dom` a su `package.json` |
| `axios` | Interna | `axios` | Usa el re-export, o `fetchAxiosConfig` para la instancia configurada |
| `react-icons` | Interna | No | Si usa iconos, declara ella misma `react-icons` `^5`; npm instala una sola copia |
| `jwt-decode` | Interna | No | Nada |
| `sileo`, `ua-parser-js` | Interna (peers opcionales desde la 1.0.0) | No | Nada hasta la 1.0.0: consulta [Actualización a la 1.0.0](#actualización-a-la-100) |
| `@tailwindcss/vite` | Interna (plugin de build, no se usa en runtime) | No | Nada |

Importa el router desde el paquete, para que la app y thecore-auth compartan un único contexto de Router:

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

Todos los exports de `react-router-dom` están disponibles desde `thecore-auth`. Un segundo `react-router-dom` en la app host significa dos contextos de Router: un `useNavigate` de una copia no ve el `<BrowserRouter>` de la otra, y la app falla con "useNavigate() may be used only in the context of a <Router>".

**Migrar una app que declara `react-router-dom`:** quítalo del `package.json` de la app, sustituye `from 'react-router-dom'` por `from 'thecore-auth'` y ejecuta `npm install`. Una app con otra major del router obtiene un error ERESOLVE en la instalación hasta que pase a la v7. Lo mismo le ocurre a una app que fija una versión de la v7 anterior a la `7.18.5`, la más baja sin avisos de seguridad conocidos: en este caso también basta con quitar `react-router-dom` de su `package.json`.

### Para agentes de IA en apps host

Pega este bloque en el `AGENTS.md` / `CLAUDE.md` de la app host:

```markdown
## Dependencias de thecore-auth
- Importa cada símbolo de React Router (`BrowserRouter`, `Routes`, `Navigate`, `useNavigate`,
  `useSearchParams`, …) desde `thecore-auth`, nunca desde `react-router-dom`.
- No añadas `react-router-dom` al package.json de esta app: thecore-auth lo declara como peer
  dependency y npm instala la única copia que usan ambos. Dos copias significan dos contextos de Router.
- `react` y `react-dom` siguen declarados por la app (`^19`).
- `react-icons`: si la app usa iconos, declara `react-icons` `^5` (misma major que thecore-auth).
- `axios`: usa el re-export de `axios` o `fetchAxiosConfig` desde `thecore-auth`.
```

---

## Actualización a la 1.0.0

thecore-auth sigue semver desde la 0.1.0 ([ADR 0009](docs/en/adr/0009-public-api-and-semver-contract.md)): un patch solo corrige, una minor añade o marca como obsoleto, y ninguno de los dos rompe tu app host. Con `"thecore-auth": "^0.1.0"` npm instala por sí solo los nuevos patches, mientras que una nueva minor 0.x espera a que subas el rango. La 1.0.0 es la primera versión con breaking changes: se listan abajo, anunciados ahora para que puedas prepararte en la línea 0.x. Cada elemento indica qué hacer; cada paso se puede dar hoy, salvo donde dice «tras la actualización».

| Qué cambia en la 1.0.0 | Qué hace tu app host |
|---|---|
| **`tokenLog` se elimina** de `config.json`. Obsoleta desde la 0.0.231, ya no tiene ningún efecto. | Elimina la clave de `config.json`. Se puede hacer hoy. |
| **Un `trustedOrigins` ausente equivale a `[]`**: la credencial actual (token de sesión o backend token) va solo al origen de `baseUri` ([ADR 0012](docs/en/adr/0012-trusted-origins.md)). | Añade `trustedOrigins` a `config.json`, listando cada otro backend al que llames con una instancia creada por `createAxiosInstances` o `fetchAxiosConfig` (`[]` si ninguno). Se puede hacer hoy, y ya restringe el token. |
| **`fetchAxiosConfig` requiere la config** ([ADR 0014](docs/en/adr/0014-axios-reads-the-effective-config.md)): ya no lee `/config.json`, y una llamada sin `config` registra un error y devuelve `undefined`. Obsoleta desde la 0.0.238, una llamada así registra un warning en consola una vez por carga de página. `createAxiosInstances` no cambia. | Si llamas a `fetchAxiosConfig` directamente, pasa `{ config: useConfig() }` como quinto argumento. Fuera de React, carga la config tú mismo y pasa el objeto completo. Se puede hacer hoy, y además la instancia sigue entonces la configuración del dispositivo. |
| **`sileo` y `ua-parser-js` pasan a ser peer dependencies opcionales** ([ADR 0013](docs/en/adr/0013-toast-library-loaded-on-demand.md)): npm ya no las instala con thecore-auth. | Si usas toasts (`sileoToastEnabled: true`, o `useToast`), añade `sileo` a tu `package.json`. Si usas `useDevice`, o toasts sin `customDeviceType`, añade `ua-parser-js`. De lo contrario no hagas nada: salen de tus dependencias runtime y de tu SBOM. |
| **`ConfigFileReader` se elimina** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Obsoleto desde la 0.0.238, registra un warning en consola una vez por carga de página. | Renderiza en su lugar [`ConfigFileReaderAllBrowser`](docs/es/components/ConfigFileReaderAllBrowser.md): abre por sí mismo el selector de archivos del navegador y pasa el evento `change` a `handleFileChange`, así que lee el archivo desde `event.target.files[0]`. Se puede hacer hoy. |
| **`Header` se elimina** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Obsoleto desde la 0.0.238, registra un warning en consola una vez por carga de página. | Renderiza [`AppHeader`](docs/es/components/AppHeader.md) con tu propio logo. Para conservar las reglas de `Header`, pasa `showLogout` en `home/:id` y `showBack` en el resto de rutas. Se puede hacer hoy. |
| **`showHeaderButton` sale de `config.json`** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Obsoleta desde la 0.0.238, registra un warning en consola una vez por carga de página cuando está presente en la configuración efectiva. | Si tu app aún necesita el ajuste, léelo con tu propia gestión de la configuración y pásalo a `AppHeader` como `showBack`; después elimina la clave. Se puede hacer hoy. |
| **`CardInputRange` se elimina** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Obsoleto desde la 0.0.238, registra un warning en consola una vez por carga de página. | Usa [`RangeCard`](docs/es/components/RangeCard.md): `minReadingPower` → `min`, `maxReadingPower` → `max`, `stepRangePower` → `step`, `rangeValue` → `value`, `setRangeValue` → `onChange`, `handleClick` → `onSave`, y pasa `title="Configurazione Potenza"`. Se puede hacer hoy. |
| **`CardInputTag` se elimina** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Obsoleto desde la 0.0.238, registra un warning en consola una vez por carga de página. thecore-auth no tiene reemplazo. | Copia [`CardInputTag`](docs/es/components/CardInputTag.md) en tu app junto con `InputGroup`, que renderiza (para SPOT RFID, en `@dev/spot-rfid`), e impórtalo desde allí. Se puede hacer hoy. |
| **`InputGroup` se elimina** ([ADR 0016](docs/en/adr/0016-product-components-leave-at-1-0-0.md)). Obsoleto desde la 0.0.238, registra un warning en consola una vez por carga de página. thecore-auth no tiene reemplazo. | Copia [`InputGroup`](docs/es/components/InputGroup.md) en tu app (para SPOT RFID, en `@dev/spot-rfid`) e impórtalo desde allí. Se puede hacer hoy. |
| **Las variables CSS `--color-spot-rfid-input-border`, `--shadow-spot-rfid-input` y `--shadow-spot-rfid-error` se eliminan** junto con `InputGroup`, su único usuario. Obsoletas desde la 0.0.238 solo en la documentación: ningún warning puede detectar una sobreescritura en tu CSS. | Si las sobreescribes, defínelas con los mismos nombres junto a tu copia de `InputGroup`, para que tus sobreescrituras sigan funcionando. De lo contrario no hagas nada. |
| **El login accesible pasa a ser la única página de login, siempre activo** ([ADR 0018](docs/en/adr/0018-accessible-login-is-opt-in.md)): contraste más marcado y controles más grandes para todas las apps host. `accessibleLogin` sale de `config.json`, y una clave que se quede ahí se ignora: `false` no recupera el aspecto antiguo. `passwordReveal` se mantiene. Anunciado solo en la documentación, sin warning en consola. | Define `accessibleLogin: true` ya para probar la nueva página de login. Si quieres el control para mostrar la contraseña, añade `passwordReveal: "timed"` o `"toggle"`; en terminales compartidos no lo actives. Tras la actualización, elimina `accessibleLogin` de `config.json`. Para conservar el color de borde y los tamaños antiguos, define las [variables CSS](docs/es/css/css-variables.md#login-accesible); el marcador de posición más oscuro no tiene una variable propia. |
| **`SmartLogin` se elimina** ([ADR 0018](docs/en/adr/0018-accessible-login-is-opt-in.md)). Obsoleto desde la 0.1.0, renderiza `Login` y registra un warning en consola una vez por carga de página. | Usa `Login`, o `loginProps` de `PackageRoutes` en las rutas por defecto: `overlayOpacity` → `backgroundOpacity`, `overlayColor` → `backgroundColor`, y añade `showDivider` y `animateEntrance` para conservar la línea y la animación. Consulta [Migrar a Login](docs/es/pages/SmartLogin.md#migrar-a-login). Se puede hacer hoy. |
| **Las variables CSS `--height-card-form-landscape`, `--login-logo-landscape-width` y `--login-logo-landscape-max-width` se eliminan.** Ninguna regla del paquete las lee, así que hoy no tienen ningún efecto. Obsoletas desde la 0.1.0 solo en la documentación: ningún warning puede detectar una sobreescritura en tu CSS. | Elimínalas de tu CSS: la página de login no cambia. Si tus propias reglas las leen, defínelas en tu CSS. Se puede hacer hoy. |
| **`backendToken` y el autologin no cambian.** | Nada. Se marcan como obsoletos en una minor 1.x posterior, una vez publicados los métodos de login seguros que los sustituyen: esa minor indica el reemplazo y registra un warning, y solo una major posterior los elimina. |

**Si no puedes actualizar**: la última versión 0.x inicia la línea de mantenimiento 0.x, que recibe correcciones de seguridad y de bugs críticos durante hasta cinco años (consulta [`SECURITY.md`](docs/es/SECURITY.md) para el período exacto). Quédate en la última versión 0.x.

---

## Release evidence

Cada versión publicada en npm tiene una GitHub Release `vX.Y.Z` que lleva su **release evidence**
([ADR 0008](docs/en/adr/0008-release-evidence.md)), siete archivos producidos todos por la run que la publicó:

| Asset | Contenido |
|---|---|
| `thecore-auth-X.Y.Z.cdx.json` | SBOM runtime (CycloneDX) de las `dependencies` |
| `thecore-auth-X.Y.Z.cdx.json.sha256` | Su checksum, en formato `sha256sum` |
| `thecore-auth-X.Y.Z-junit.xml` | Informe de tests (JUnit XML) |
| `thecore-auth-X.Y.Z-coverage-summary.json` | Resumen de la coverage (istanbul `json-summary`) |
| `thecore-auth-X.Y.Z.vex.cdx.json` | Statements VEX (CycloneDX) de los advisories que no afectan a thecore-auth |
| `thecore-auth-X.Y.Z-audit.json` | Informe de auditoría (JSON): cada advisory sobre una dependencia runtime, si un statement VEX lo cubre, y los statements aplicados |
| `thecore-auth-X.Y.Z-licences.json` | Informe de licencias (JSON): versión, licencia, veredicto y motivo de cada dependencia runtime |

Antes de que nada llegue a npm, la run de publish verifica el SBOM (presente, coincidente con su
`.sha256`, CycloneDX, referido a este paquete y a esta versión), audita las dependencias runtime en
busca de advisories de cualquier severidad
([ADR 0011](docs/en/adr/0011-audit-every-severity-with-vex.md)), comprueba sus licencias y ejecuta
lint y los tests con los umbrales de coverage del 100%. Una comprobación en rojo detiene la run: nada
llega a npm. El SBOM de la Release es el mismo archivo que esas comprobaciones juzgaron.

Después, la run guarda los siete archivos en una Release en **draft** y sube la versión a npm como
**staged version**, que nadie puede instalar hasta que el maintainer la apruebe con 2FA
([ADR 0017](docs/en/adr/0017-trusted-staged-publishing.md)). Tras la aprobación, la run comprueba que
npm sirve el mismo tarball que dejó en staging y hace pública la Release. El workflow no tiene ningún
token de npm: npm lo reconoce por su identidad de GitHub (trusted publishing). Una subida fallida
detiene la run antes del staging, de modo que ninguna versión está en npm sin su evidence guardada.

Un advisory supera la auditoría solo cuando `vex.cdx.json`, en la raíz del repositorio, contiene un
statement que lo cubre: el id del advisory (`GHSA-…`), el paquete como purl npm en `affects`,
`analysis.state` (`not_affected` y `false_positive` lo resuelven), `analysis.justification`,
`analysis.detail` y la propiedad `thecore:expires` (`YYYY-MM-DD`). Un statement caducado o incompleto
hace fallar la auditoría. La Release lleva el archivo VEX que leyó la run de publish, de modo que una
app host puede usar sus statements en su propia gestión de vulnerabilidades.

Para verificar un SBOM descargado, deja ambos archivos en la misma carpeta y ejecuta:

```bash
sha256sum -c thecore-auth-X.Y.Z.cdx.json.sha256
# thecore-auth-X.Y.Z.cdx.json: OK
```

El tarball de npm también lleva provenance: `npm audit signatures` en la app host comprueba que fue
construido por el workflow de publish de este repositorio.

Volver a ejecutar el workflow es seguro: actúa según lo que encuentra.

| Versión en npm | Release `vX.Y.Z` | Qué hace la run |
|---|---|---|
| no | ninguna | Crea el draft, deja la versión en staging, espera hasta 30 minutos la aprobación y hace pública la Release |
| no | draft, no marcado como staged | Elimina el draft y lo crea de nuevo, y luego como arriba |
| no | draft marcado como staged | Nada, y la run termina en verde: la versión espera la aprobación |
| no | pública | Falla: esa Release no puede contener la evidence de esta run |
| sí | draft completo (siete assets subidos) | Hace público ese draft, sin tocar sus assets; falla si está marcado con una integrity distinta |
| sí | draft incompleto | Falla y enumera lo que falta |
| sí | pública | Nada, y la run termina en verde |
| sí | ninguna | Crea la Release con la evidence de esta run, sobre el commit que publicó la versión |

El workflow solo elimina drafts no marcados como staged, nunca una Release pública ni un tag. Las runs
se esperan unas a otras, y una run se detiene si npm o GitHub no responden.

Las Releases anteriores se dejan como estaban: de `v0.0.227` a `v0.0.229` llevan solo
`sbom.cdx.json`, y las publicadas hasta `v0.0.238` no tienen informe de auditoría ni de licencias.

---

## Seguridad

- **Reporta una vulnerabilidad** en privado, como se describe en [`SECURITY.md`](docs/es/SECURITY.md):
  GitHub private vulnerability reporting, o correo electrónico. No abras una issue pública.
  `SECURITY.md` también indica las versiones soportadas y el período de soporte.
- **[Gestión de vulnerabilidades](docs/es/security/vulnerability-handling.md)**: cómo se triaja,
  corrige y divulga un reporte, cómo se avisa a los productos downstream y la ruta del Art. 14 del
  Cyber Resilience Act.
- **[Threat model](docs/es/security/threat-model.md)**: los riesgos que thecore-auth acepta (token de
  sesión en `localStorage`, `backendToken` público) y mitiga (sin tokens en la consola, orígenes de
  confianza, cadena de suministro), y qué le pide cada uno a tu app host y a tu backend. Léelo antes
  de pasar a producción: en resumen, sirve una Content Security Policy estricta, no renderices nunca
  HTML sin sanear, añade `trustedOrigins` a `config.json` y usa `backendToken` solo con `autoLogin`.

---

## Personalización CSS

Sobreescribe los design tokens del paquete en tu propio archivo CSS:

```css
:root {
  /* Colores de marca */
  --color-primary: #3b82f6;
  --color-primary-hover: #2563eb;
  --color-primary-text: #ffffff;

  /* Colores de alerta */
  --color-danger: #ef4444;
  --color-success: #22c55e;
  --color-warning: #f59e0b;
  --color-info: #3b82f6;

  /* Dimensiones del formulario de login */
  --height-card-form: auto;
  --width-card-form: 400px;
  --max-width-card-form: 90vw;
  --padding-input: 0.75rem 1rem;
  --input-radius: 0.5rem;

  /* Botones */
  --padding-primary-button: 0.75rem 1.5rem;
  --radius-primary-button: 0.5rem;
}
```

---

## Configuración del deploy (`setup-deploy`)

`npx setup-deploy`, ejecutado en la raíz de la app host, crea la carpeta `installations/` (archivos
Docker, `abslabs_dev/docker_host`, `abslabs_dev/docker.env`) y copia la plantilla GitLab CI del paquete
en `.gitlab-ci.yml`. Volver a ejecutarlo actualiza a la plantilla un `.gitlab-ci.yml` existente.

La plantilla ejecuta tres jobs en la rama `release/3`, cuando cambia `package.json`:

| Job | Imagen | Qué hace |
|-----|--------|----------|
| `bundle` | `$NODE_IMAGE` (`node:26-alpine`) | Escribe `.npmrc`, ejecuta `npm ci` y el build de producción, y pasa `dist/` como artefacto. |
| `build` | `docker:28.0.4` | Construye la imagen nginx (`installations/Dockerfile`, `nginx:1.30-alpine`) a partir de `dist/` y la sube al registry. |
| `deploy` | `docker:28.0.4` | Arranca la imagen en cada host de deploy. |

`npm ci` instala exactamente las versiones de `package-lock.json`, por lo que la app host debe
commitear su lockfile; la plantilla ya no lo elimina. La versión de Node es la variable `NODE_IMAGE`
al inicio de la plantilla.

El job `deploy` se conecta por SSH a cada host listado en un archivo `installations/*/docker_host`. Lee
estas variables CI/CD de GitLab:

| Variable | Obligatoria | Contenido |
|----------|-------------|-----------|
| `SSH_PRIVATE_KEY` | sí | Clave privada que el runner usa para acceder a los hosts de deploy. |
| `SSH_KNOWN_HOSTS` | no (recomendada) | Líneas `known_hosts` de los hosts de deploy. |

Con `SSH_KNOWN_HOSTS` definida, el job comprueba la clave SSH de cada host de deploy contra ella
(`StrictHostKeyChecking yes`): un host cuya clave no coincide hace fallar el job antes de enviar
cualquier archivo o secreto. Sin ella (ausente o vacía) el job acepta cualquier clave de host, como
las versiones anteriores de la plantilla, y registra una advertencia.

Para rellenarla, ejecuta desde una red de confianza, una vez por cada host de deploy, y pega la salida
combinada como valor de la variable (tipo *Variable*; no hace falta enmascararla, porque las claves de host
son públicas):

```bash
ssh-keyscan -p <port> <host>
```

Cuando cambie la clave de un host de deploy, actualiza la variable.

---

## Ejemplo completo de app React

A continuación se muestra un ejemplo mínimo pero completo de una aplicación React usando `thecore-auth`.

### Estructura de archivos

```
my-app/
├── public/
│   └── config.json
├── src/
│   ├── pages/
│   │   ├── Dashboard.jsx
│   │   └── Perfil.jsx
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
  "baseUri": "https://api.ejemplo.com",
  "authenticatedEndpoint": "/auth/login",
  "usersEndpoint": "/auth/me",
  "heartbeatEndpoint": "/auth/refresh",
  "firstPrivatePath": "/dashboard",
  "firstPrivateTitle": "Dashboard",
  "defaultTitle": "Mi App",
  "infiniteSession": false,
  "timeDeducted": 60000,
  "renewTokenFromResponse": false,
  "alertTimeout": 4000,
  "axiosErrors": {
    "unauthorized": "Tu sesión ha expirado.",
    "notFound": "Página no encontrada.",
    "defaultMessage": "Se produjo un error."
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "accessibleLogin": false,
  "passwordReveal": "never",
  "backendToken": "",
  "isDebug": false,
  "environmentInfoLog": false,
  "isDevelopment": false,
  "hasSessionKey": false,
  "appKey": "mi-app",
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
    { "path": "/perfil", "title": "Perfil" }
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
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ConfigProvider>
        <LoadingProvider>
          <AlertProvider>
            <AuthProvider>
              <LoginFormProvider
                title="Bienvenido de nuevo"
                label="Dirección de email"
                buttonText="Iniciar sesión"
              >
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

import Dashboard from './pages/Dashboard';
import Perfil from './pages/Perfil';
import Header from './components/Header';

const privateRoutes = [
  { path: '/perfil', element: <Perfil /> }
];

export default function App() {
  return (
    <RouteProvider privateRoutes={privateRoutes} publicRoutes={[]}>
      <PackageRoutes
        firstPrivateElement={<Dashboard />}
        headerComponent={<Header />}
        showHeaderOnLogin={false}
      />
    </RouteProvider>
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
      <Link to="/dashboard">Mi App</Link>
      {isAuthenticated && (
        <nav style={{ display: 'flex', gap: '1rem' }}>
          <Link to="/perfil">Perfil</Link>
          <button onClick={handleLogout}>Cerrar sesión</button>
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

  const handleAccion = async () => {
    setIsLoading(true);
    try {
      // simulación de llamada a la API
      await new Promise((resolve) => setTimeout(resolve, 1500));
      activeAlert('success', '¡Acción completada con éxito!');
    } catch {
      activeAlert('danger', 'Algo salió mal.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <main style={{ padding: '2rem' }}>
      <h1>Dashboard</h1>
      <p>API: {config.baseUri}</p>
      <button onClick={handleAccion}>Ejecutar acción</button>
    </main>
  );
}
```

### `src/pages/Perfil.jsx`

```jsx
import { useForm, useAlert, useAuth } from 'thecore-auth';

export default function Perfil() {
  const { values, handleChange, resetForm } = useForm({ nombre: '', bio: '' });
  const { activeAlert } = useAlert();
  const { createAxiosInstances } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const axios = createAxiosInstances();
    try {
      await axios.put('/perfil', values);
      activeAlert('success', '¡Perfil actualizado!');
    } catch {
      activeAlert('danger', 'Error al actualizar el perfil.');
    }
  };

  return (
    <main style={{ padding: '2rem' }}>
      <h1>Perfil</h1>
      <form onSubmit={handleSubmit}>
        <div>
          <label>Nombre</label>
          <input
            value={values.nombre}
            onChange={(e) => handleChange('nombre', e.target.value)}
          />
        </div>
        <div>
          <label>Bio</label>
          <textarea
            value={values.bio}
            onChange={(e) => handleChange('bio', e.target.value)}
          />
        </div>
        <button type="submit">Guardar</button>
        <button type="button" onClick={resetForm}>Restablecer</button>
      </form>
    </main>
  );
}
```

---

## Variables CSS

Todos los aspectos visuales del paquete están controlados mediante propiedades CSS personalizadas.
Sobreescríbelas en tu propio bloque `:root {}` después de importar el CSS del paquete.

| Idioma | Enlace |
|--------|--------|
| 🇬🇧 English | [docs/css-variables.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/css-variables.md) |
| 🇮🇹 Italiano | [docs/it/css-variables.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/css-variables.md) |
| 🇪🇸 Español | [docs/es/css/css-variables.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/css/css-variables.md) |

---

## Sistema de Modales

Referencia completa de la API, guía de estilos y ejemplos de uso para el sistema centralizado de modales (`useModal`, `openModal`, `closeModal`).

| Idioma | Enlace |
|--------|--------|
| 🇬🇧 English | [docs/modal.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/modal.md) |
| 🇮🇹 Italiano | [docs/it/modal.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/modal.md) |
| 🇪🇸 Español | [docs/es/modal.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/modal.md) |

---

## Repositorio

- GitHub: [https://github.com/SantiGalvan/thecore-auth](https://github.com/SantiGalvan/thecore-auth)
- npm: `npm install thecore-auth`

---

## Dev container

Quienes contribuyen a este repo (no quienes consumen el paquete publicado) usan Odoo Project como
rastreador de issues del sprint, mediante la CLI [Odooly](https://pypi.org/project/odooly/). Ver
`docs/agents/issue-tracker.md` y `docs/agents/release-tracking.md` para el flujo completo que
habilita esta configuración.

El devcontainer monta `~/.odooly/odooly.ini` **de solo lectura desde el host** — nunca se copia al
sistema de archivos del contenedor ni se sube al repo, porque contiene una API key personal de
Odoo. Créalo en tu host (no dentro del contenedor) antes de reconstruir:

```ini
[labs]
server = https://odoo.labs.bancolini.com
database = odoo
username = <tu login de Odoo>
api_key = <tu API key de Odoo>
```

Luego ejecuta **"Dev Containers: Rebuild Container"**. Si falta el archivo, el contenedor se
construye igualmente, pero cualquier skill relacionada con Odoo se detendrá y te pedirá crearlo,
sin pedirte nunca que pegues la key.

### Estado de Claude Code

El devcontainer monta un volumen Docker con nombre (`thecore-auth-claude-config-<id>`) en
`/home/node/.claude`, de modo que el estado de usuario de Claude Code (plugins y marketplaces
instalados, login, memoria) sobrevive a **"Rebuild Container"**. El plugin de skills de Matt Pocock
(`skills-for-real-engineers`, del directorio de plugins de Anthropic) está
declarado en `.claude/settings.json`, así que Claude Code ofrece instalarlo la primera vez que abres
el repo y lo marcas como confiable. Para empezar desde un estado limpio de Claude Code, elimina ese
volumen de Docker y reconstruye el contenedor.

### Herramientas de diseño

El plugin de diseño [impeccable](https://impeccable.style) está declarado en `.claude/settings.json`,
así que Claude Code ofrece instalarlo cuando abres el repo y lo marcas como confiable. Para
instalarlo a mano, ejecuta `/plugin install impeccable@thecore-auth`.

- **Versión fija**: el proyecto declara su propio marketplace, `thecore-auth`, que fija el plugin en
  un tag de release (`ref`) y un commit (`sha`) revisados. El plugin ejecuta código en cada sesión y
  en cada edición, por lo que una versión nueva solo llega mediante un pull request que cambie ambos
  valores. Si ya habías instalado `impeccable@impeccable` por tu cuenta, desinstálalo: sigue la
  última versión.
- **Telemetría**: desactivada para todo el proyecto en `.impeccable/config.json`. Los ajustes
  personales van en `.impeccable/config.local.json`, que git ignora junto con los archivos de runtime
  del plugin.

El dev container también instala Chromium, para comprobar en pantalla los cambios de layout. Es solo una
herramienta de desarrollo: no está en `package.json`, ni en el paquete publicado, ni en la CI. Con
`npm run dev` en ejecución, inícialo con:

```bash
chromium --headless --no-sandbox --remote-debugging-port=9222 http://localhost:5173/
```

Luego contrólalo con el protocolo DevTools en el puerto 9222 y espera al formulario de login antes de
hacer una captura: la opción `--screenshot` captura la página antes de que React la renderice. El
contenedor no permite el sandbox de Chromium, de ahí `--no-sandbox`: abre con él solo la app local.

### Hook pre-commit de escaneo de secretos

`.githooks/pre-commit` escanea las líneas añadidas de cada commit en busca de formatos de token
conocidos y de valores `password`/`secret`/`token`/`api_key`/`backendToken` escritos en claro, y
bloquea el commit indicando archivo, línea y nombre del patrón. El devcontainer lo activa al
crearse; en cualquier otro clon ejecuta una vez `git config core.hooksPath .githooks`. Para un falso
positivo confirmado, añade `secret-check: allow` al final de esa línea.
