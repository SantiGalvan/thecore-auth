# Login

> [English](../../pages/Login.md) | [Italiano](../../it/pages/Login.md)

## Descripción general

`Login` es la página de login estándar. Renderiza un layout de tarjeta con el logo en un lado y `LoginForm` en el otro. Gestiona automáticamente cuatro escenarios:

1. **Ya autenticado** — si hay un token válido e ID de usuario en el almacenamiento, el usuario es navegado inmediatamente a `firstPrivatePath + user.id`.
2. **Auto-login activo, esperando** — muestra la [pantalla de carga](../routing/PackageRoutes.md#pantalla-de-carga) a pantalla completa mientras el flujo de auto-login se ejecuta.
3. **Auto-login fallido** — renderiza `AutoLoginFallback` (o el `DefaultAutoLoginFallback` integrado) con el error y el reintento del auto-login.
4. **Fallback de login con credenciales** — con `autoLoginCredentialFallback: true` en `config.json`, un auto-login fallido (o un login con credenciales que terminó) renderiza la página de login normal más un botón **Riprova accesso automatico** en lugar del fallback; véase [Fallback de login con credenciales](#fallback-de-login-con-credenciales).

El formulario es gestionado por `LoginFormContext`. Los overrides de estilo también se leen desde `LoginFormContext`.

## Importación

```js
import { Login } from 'thecore-auth';
```

`Login` es renderizado automáticamente en la ruta `"/"` por `PackageRoutes`. La importación directa solo es necesaria para árboles de rutas personalizados.

## Props

| Nombre | Tipo | Por defecto | Requerido | Descripción |
|--------|------|-------------|-----------|-------------|
| `Logo` | `React.ComponentType` | `undefined` | No | Componente SVG/imagen renderizado en el área del logo de la tarjeta |
| `AutoLoginFallback` | `React.ComponentType<{ error: unknown, retry: () => void }>` | `DefaultAutoLoginFallback` | No | Componente mostrado cuando falla el auto-login; recibe el error como prop `error` y el reintento del auto-login (`retryAutoLogin` de `useAuth()`) como prop `retry` |
| `backgroundSrc` | `string` | la variable CSS `--bg-image` | No | URL de la imagen de fondo |
| `backgroundOpacity` | `number` | `0.5` | No | Opacidad de toda la capa de fondo, imagen y color juntos, de 0 a 1 |
| `backgroundColor` | `string` | `#f1f1f1` | No | Color CSS detrás de la imagen |
| `cardVariant` | `'solid' \| 'glass'` | `'solid'` | No | Aspecto de la tarjeta; `'glass'` deja ver a través el fondo desenfocado |
| `cardPosition` | `'center' \| 'left' \| 'right'` | `'center'` | No | Posición horizontal de la tarjeta |
| `logoPosition` | `'left' \| 'top'` | `'left'` | No | Posición del logo, solo en pantallas de al menos 640px de ancho |
| `showDivider` | `boolean` | `false` | No | Línea entre el logo y el formulario cuando están uno al lado del otro |
| `animateEntrance` | `boolean` | `false` | No | La tarjeta aparece con un fundido y se desliza hacia arriba al abrir la página |

Las props desde `backgroundSrc` en adelante se describen en [Opciones visuales](#opciones-visuales).

## Opciones visuales

Sin estas props la página tiene el aspecto de siempre. Una app con las rutas por defecto las pasa mediante [`loginProps` de `PackageRoutes`](../routing/PackageRoutes.md#opciones-de-la-página-de-login).

```jsx
<Login
  Logo={Logo}
  backgroundSrc="/images/warehouse.jpg"
  backgroundOpacity={0.8}
  cardVariant="glass"
  cardPosition="right"
  logoPosition="top"
  animateEntrance
/>
```

- **Fondo**: un valor que no pases conserva su valor por defecto, así que puedes cambiar solo la opacidad. `backgroundSrc` acepta cualquier URL, también con espacios, comillas o paréntesis.
- **Tarjeta glass**: teñida con `--color-form`, así que tu color de tarjeta se sigue aplicando: para cambiar el tinte define esa variable, porque una clase de fondo en `styleCardForm` queda debajo del tinte. Las etiquetas y el marcador de posición conservan un contraste de al menos 4.5:1 también sobre una imagen oscura, con los colores por defecto. Un navegador sin `backdrop-filter` muestra la tarjeta opaca.
- **Versión y reintento del autologin**: están fuera de la tarjeta, directamente sobre el fondo. Comprueba que `--color-primary` se lea bien sobre tu imagen.
- **Posición de la tarjeta**: la tarjeta ocupa el 85% del ancho de la página, hasta 1136px. Reduce `--max-width-card-form` para que el desplazamiento se note más.
- **Posición del logo**: por debajo de 640px el logo está siempre encima del formulario, sea cual sea el valor. Con `'top'` la altura de la tarjeta (`--height-card-form`) pasa a ser un mínimo.
- **Línea divisoria**: se dibuja solo con un `Logo` al lado del formulario, así que nunca por debajo de 640px ni con `logoPosition="top"`.
- **Animación de entrada**: se ejecuta una sola vez, y nunca cuando el usuario pide movimiento reducido (`prefers-reduced-motion`).
- Un valor desconocido de `cardVariant`, `cardPosition` o `logoPosition` cuenta como el valor por defecto.
- `styleCardForm` añade sus clases a las de estas opciones. `overrideStyle.cardForm` sustituye también las clases de `cardVariant`, `logoPosition` y `animateEntrance`, y `overrideStyle.container` las de `cardPosition`.

## Fallback de auto-login por defecto

Cuando el auto-login falla y no se pasa ningún `AutoLoginFallback`, `Login` muestra `DefaultAutoLoginFallback`: un mensaje centrado, una línea de detalle y un botón **Riprova**. El mensaje y el detalle dependen de la causa del error:

| Causa | Mensaje | Detalle |
|-------|---------|---------|
| La petición no recibió respuesta (red inaccesible) | `Impossibile raggiungere il server.` | `Controlla la connessione di rete e riprova.` |
| Estado de la respuesta `401` o `403` (token del backend no válido o caducado) | `Token non valido o scaduto.` | `Le credenziali di accesso automatico non sono più valide.` |
| Estado de la respuesta `500` o superior | `Errore del server.` | `Il servizio non è al momento disponibile. Riprova più tardi.` |
| Cualquier otro estado de la respuesta | `Errore <status>.` (p. ej. `Errore 404.`) | `Si è verificato un errore imprevisto.` |
| Cualquier otro caso, incluida una respuesta correcta sin usuario | `Accesso automatico non riuscito.` | `Si è verificato un errore imprevisto.` |

**Riprova** ejecuta el auto-login de nuevo sin recargar la página: `Login` muestra el loader mientras se ejecuta, y después lleva al usuario a la página de destino si tiene éxito, o vuelve a mostrar el fallback con el nuevo error si falla.

El fallback no ofrece ninguna forma de llegar al formulario de credenciales, por diseño: una instalación con auto-login inicia sesión con el token del backend compartido por toda la instalación, por lo que sus usuarios no tienen credenciales propias. Una instalación cuyos usuarios también tienen credenciales activa en su lugar el [fallback de login con credenciales](#fallback-de-login-con-credenciales).

Para un comportamiento distinto (otros textos o layout, otras acciones) pasa tu propio componente mediante `AutoLoginFallback`; recibe el mismo `error`, y `retry` para ejecutar el auto-login de nuevo.

## Fallback de login con credenciales

Con `autoLogin: true` y `autoLoginCredentialFallback: true` en `config.json`, un auto-login fallido no renderiza `AutoLoginFallback`: `Login` muestra la página de login normal (formulario, logo, versión, estilos) y, al final, un botón **Riprova accesso automatico**. La página no muestra ningún mensaje de error; el error queda en la consola y en `autoLoginError`.

- **Riprova accesso automatico** ejecuta `retryAutoLogin()`: el loader mientras se ejecuta, y después la página de aterrizaje si tiene éxito, o de nuevo la página de login con el botón si falla.
- Un login a través del formulario se comporta como en una instalación sin auto-login. Cuando esa sesión termina (logout, expiración, 401) el usuario vuelve a esta página y el auto-login no se ejecuta por sí solo: solo el botón lo inicia.

`autoLoginCredentialFallback` se ignora cuando `autoLogin` está desactivado; ausente o `false`, la página se comporta como se describe arriba (escenarios 2 y 3).

## Login fallido

Un login que falla deja al usuario en el formulario con una sola alerta de tipo danger:

| Causa | Alerta |
|-------|--------|
| Sin respuesta (servidor inaccesible) | `axiosErrors.networkError` de `config.json`; sin la clave, `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.` |
| Respuesta correcta sin token de sesión | `axiosErrors.defaultMessage` |
| Respuesta con un estado de error | El texto para ese estado (`axiosErrors`, o `getAxiosErrorMessage` de `AuthProvider`, que también puede suprimir la alerta) |

`getAxiosErrorMessage` no se llama en los dos primeros casos.

Mientras hay un login en curso, el botón de envío está deshabilitado y un segundo envío se ignora. Tras un fallo se puede enviar un nuevo login de inmediato, y el foco vuelve al campo que hay que corregir; véase [LoginForm](../components/LoginForm.md#notas).

## Login accesible

Con `accessibleLogin: true` en `config.json`, o en la configuración del dispositivo de un solo dispositivo, `Login` es más fácil de leer y de manejar. Ausente o `false`, la página tiene el aspecto de siempre.

> Desde la 1.0.0 el login accesible es el único aspecto de `Login`, siempre activo, y `accessibleLogin` se elimina: véase [Actualización a la 1.0.0](../../../DOCUMENTATION_ES.md#actualización-a-la-100). Actívalo ya para probarlo.

- **Contraste**: borde del input y marcador de posición más oscuros. El botón de envío, la versión y el botón **Riprova accesso automatico** conservan los colores que tienen sin la opción.
- **Tamaño**: campos y botón de envío de 48px de alto, texto de los campos a 16px.
- **Loader**: un overlay más oscuro detrás del spinner, donde el loader es el spinner (tus propias rutas, o [un spinner tuyo](../routing/PackageRoutes.md#conservar-el-spinner)), también durante el auto-login, así que su texto blanco alcanza 4.5:1 incluso sobre una página blanca. Cuando la página de login se cierra, el overlay vuelve a ser el predeterminado.
- **Mostrar contraseña**: un botón **Mostra password** / **Nascondi password** dentro del campo de contraseña, solo si [`passwordReveal`](#mostrar-la-contraseña) lo pide.

Los colores y los tamaños son nuevos valores por defecto de las variables CSS enumeradas en [Variables CSS](../css/css-variables.md#login-accesible), así que los valores que defina tu app siguen prevaleciendo:

- Si defines `--padding-input` o `--padding-primary-button`, los campos o el botón conservan tu padding y pueden quedarse por debajo de 48px. Elimina la sobreescritura para obtener el tamaño mayor.
- El texto blanco sobre el color primario por defecto tiene un contraste de 3.04:1, por debajo del 4.5:1 de WCAG AA. Si tu instalación lo necesita, define `--color-primary` y `--color-primary-hover` con colores más oscuros.

`overrideStyle` funciona como sin la opción. Los motivos están en el [ADR 0018](../../en/adr/0018-accessible-login-is-opt-in.md).

### Mostrar la contraseña

`passwordReveal` elige cómo puede el usuario mostrar la contraseña escrita. Solo se lee con `accessibleLogin: true`, y una configuración del dispositivo puede establecerla para un solo dispositivo.

| Valor | Comportamiento |
|-------|----------------|
| `"never"` (por defecto, clave ausente) | No hay botón para mostrar la contraseña |
| `"timed"` | La contraseña vuelve a ocultarse 10 segundos después de la pulsación que la mostró. La duración es fija, y seguir escribiendo no la reinicia |
| `"toggle"` | La contraseña permanece visible hasta que el usuario la oculta |
| Cualquier otro valor, incluidos `""` y `null` | Como `"never"`, con un warning en la consola por carga de página |

Con `"timed"` y `"toggle"` la contraseña empieza oculta, y también se oculta con una segunda pulsación, en cada envío y cuando la página pasa a segundo plano (otra pestaña, un dispositivo en reposo).

En terminales compartidos y en pantallas a la vista del público mantén `"never"`: véase [el threat model](../security/threat-model.md#6-contraseña-mostrada-en-pantalla).

## Uso

### Vía `PackageRoutes` (estándar)

```jsx
import { PackageRoutes } from 'thecore-auth';
import Logo from './assets/logo.svg?react';

function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      pathImg="/assets/logo.svg"
    />
  );
}
```

### Fallback de auto-login personalizado

```jsx
import { PackageRoutes } from 'thecore-auth';
import Logo from './assets/logo.svg?react';
import AutoLoginError from './components/AutoLoginError';

// AutoLoginError receives { error, retry } as props
function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      loginProps={{ AutoLoginFallback: AutoLoginError }}
    />
  );
}
```

En un árbol de rutas personalizado, pásalo a `Login`:

```jsx
import { Login } from 'thecore-auth';
import Logo from './assets/logo.svg?react';
import MyAutoLoginError from './components/MyAutoLoginError';

<Route index element={<Login Logo={Logo} AutoLoginFallback={MyAutoLoginError} />} />
```

Un fallback personalizado con su propio botón de reintento:

```jsx
const MyAutoLoginError = ({ error, retry }) => (
  <section>
    <p>Sign-in failed: {error?.message}</p>
    <button onClick={retry}>Try again</button>
  </section>
);
```

## Notas

- La insignia de versión (arriba a la izquierda) se muestra cuando `version` o `customVersion` está establecido en `LoginFormContext`.
- El layout y las clases de estilo pueden ser sobreescritas mediante `overrideStyle` de `LoginFormContext` (claves: `container`, `cardForm`, `containerLogo`, `logo`).
- `Login` debe montarse dentro de `LoginFormProvider` (no envuelve ninguno por sí misma); fuera de él la página lanza `Non puoi modificare La login`.
- El logo proviene solo de la prop `Logo`: `LogoImg` de `LoginFormContext` no se renderiza.
- `Login` llama a `useViewportHeight()` para corregir el problema `100vh` en navegadores móviles.
- En pantallas pequeñas la altura de la tarjeta es un mínimo: la tarjeta crece con su contenido, un logo alto se reduce a su cuota de la tarjeta y la página se desplaza cuando hace falta.
- Mientras se muestra el botón **Riprova accesso automatico**, el contenedor de la página mantiene `4rem` de padding debajo del formulario para él, también cuando `overrideStyle.container` sustituye las clases por defecto.
- `DefaultAutoLoginFallback` es un componente interno y no se exporta desde el paquete.
