# SmartLogin

> [English](../../en/pages/SmartLogin.md) | [Italiano](../../it/pages/SmartLogin.md)

> **Obsoleto.** `SmartLogin` se elimina en la 1.0.0 ([ADR 0018](../../en/adr/0018-accessible-login-is-opt-in.md), punto 7). Usa [`Login`](Login.md), que tiene las mismas opciones visuales. En el primer render de cada carga de página registra un `console.warn` que nombra `Login` y la 1.0.0.

## Descripción general

`SmartLogin` renderiza `Login` y traduce sus propias props a las de `Login`. Todo lo demás, incluidos el auto-login y sus fallbacks, se describe en [Login](Login.md).

## Importación

```js
import { SmartLogin } from 'thecore-auth';
```

## Props

| Nombre | Tipo | Por defecto | En `Login` |
|--------|------|-------------|------------|
| `Logo` | `React.ComponentType` | `undefined` | `Logo` |
| `backgroundSrc` | `string` | la variable CSS `--bg-image` | `backgroundSrc` |
| `overlayOpacity` | `number` | `0.5` | `backgroundOpacity` |
| `overlayColor` | `string` | `'#f1f1f1'` | `backgroundColor` |
| `cardVariant` | `'solid' \| 'glass' \| 'minimal'` | `'solid'` | `cardVariant`; `'minimal'` tiene el aspecto de `'solid'` |
| `cardPosition` | `'center' \| 'left' \| 'right'` | `'center'` | `cardPosition` |
| `logoPosition` | `'left' \| 'top'` | `'left'` | `logoPosition` |
| `animateEntrance` | `boolean` | `true` | `animateEntrance`, allí desactivada por defecto |
| `showPasswordToggle` | `boolean` | `true` | Sin equivalente. `false`, o cualquier valor falsy, elimina el control para mostrar la contraseña, diga lo que diga `passwordReveal`; en los demás casos deciden [`accessibleLogin` y `passwordReveal`](Login.md#login-accesible) |

`SmartLogin` dibuja siempre la línea entre el logo y el formulario: en `Login` es `showDivider`, desactivada por defecto. No tiene la prop `AutoLoginFallback`: para sustituir el fallback por defecto del auto-login, usa `Login`.

## Migrar a Login

En las rutas por defecto, elimina tu propia ruta de login y pasa las opciones a `PackageRoutes`:

```jsx
// Before
<SmartLogin Logo={Logo} backgroundSrc="/images/office.jpg" overlayOpacity={0.6} cardVariant="glass" />

// After
<PackageRoutes
  logoImg={Logo}
  loginProps={{
    backgroundSrc: '/images/office.jpg',
    backgroundOpacity: 0.6,
    cardVariant: 'glass',
    showDivider: true,
    animateEntrance: true,
  }}
/>
```

En un árbol de rutas personalizado, renderiza `Login` con las mismas props. Si usabas `showPasswordToggle={false}`, no incluyas `passwordReveal` en `config.json`, o defínelo como `"never"`: por defecto no hay control para mostrar la contraseña.

## Qué cambió en la 0.0.243

Hasta la 0.0.242 `SmartLogin` era una página independiente. Ahora se comporta como `Login`:

- Ejecuta el auto-login y muestra su fallback, o el formulario con el fallback de login con credenciales.
- El control para mostrar la contraseña existe solo con `accessibleLogin` activo y `passwordReveal` definido como `"timed"` o `"toggle"`.
- Cada clave de `overrideStyle` sustituye las clases por defecto de su slot, y `container` también se aplica.
- `cardVariant="minimal"` tiene el aspecto de `"solid"`.
- El navegador detiene un envío con campos vacíos o no válidos.
- El botón de envío no muestra spinner: el loader ya cubre el formulario.
- El id de la página es `login-page`, y los ids de los campos son `user-email` y `password`: actualiza las reglas CSS y los tests que usan los antiguos, o las clases `lp-*`.
- En una pantalla vertical de al menos 640px de ancho (una tablet), el logo está al lado del formulario: la página antigua lo ponía siempre encima. Pasa `logoPosition="top"` para mantenerlo ahí. Por debajo de 640px está siempre encima, también en horizontal.
- Con el logo encima del formulario, el logo ya no está atenuado, no tiene ninguna línea debajo y puede ser más grande: hasta `--login-logo-max-width` y el 20% de la altura en pantallas anchas, en lugar de 160×90px.
- Sin `Logo`, su mitad de la tarjeta queda vacía, en lugar de dejar el formulario en el centro.
- Durante un login los campos ya no se deshabilitan: el loader los cubre, y un segundo envío se ignora.
- La página ya no añade `role` ni `aria-label` a la página, el formulario, la versión y el logo: da un nombre al logo en tu componente si lo necesitas.
