# Loader

> [English](../../../docs/en/components/Loader.md) | [Versione italiana](../../../docs/it/components/Loader.md)

## Descripción general

`Loader` es un overlay animado a pantalla completa mostrado durante la carga inicial de la app. Lee `isLoading` de `LoadingContext` y `customLoginTimeout` de `ConfigContext`. El overlay aparece con fade-in al inicio de la carga y desaparece con fade-out (300 ms) al finalizar; una vez terminado el fade-out, el overlay se elimina de la página, por lo que ya no la cubre. Mientras no hay nada cargando, `Loader` no renderiza nada. Mientras se ejecuta el autologin, es visible en la página de login aunque `isLoading` sea false, cuando es el componente de carga de `LoadingProvider` (`defaultComponent` o `setLoadingComponent`), también dentro de un componente tuyo. Los lectores de pantalla lo anuncian. En cada montaje se elige un gradiente aleatorio de una paleta predefinida; la paleta puede reemplazarse o extenderse a través de props.

En las rutas por defecto no necesitas montarlo: [`PackageRoutes`](../routing/PackageRoutes.md#pantalla-de-carga) ya lo muestra como pantalla de carga, con el logo de la página de login.

## Importación

```js
import { Loader } from 'thecore-auth';
```

## Props

| Nombre | Tipo | Por defecto | Requerido | Descripción |
|---|---|---|---|---|
| `gradients` | `string[]` | `undefined` | No | Reemplaza toda la lista de gradientes predefinida. Si se omite, se usa la paleta por defecto (más `moreGradients`) |
| `moreGradients` | `string[]` | `undefined` | No | Clases de gradiente Tailwind adicionales añadidas a la lista predefinida |
| `containerSize` | `string` | `undefined` | No | Clases de tamaño Tailwind pasadas al contenedor interno de `LogoLoader`. Si se omite, el loader del logo mide 420px, o menos en pantallas estrechas y bajas (como máximo el 90% del ancho y del alto) |
| `overlayStyle` | `string` | `undefined` | No | Reemplaza las clases de posicionamiento predeterminadas del overlay (`fixed top-0 … flex items-center justify-center z-999 transition-opacity duration-300`) |
| `NewLogoLoader` | `ComponentType` | `undefined` | No | Componente personalizado renderizado en lugar de `LogoLoader`. Aporta su propio texto para los lectores de pantalla, si lo tiene |
| `Logo` | `ComponentType` | `undefined` | No | Componente SVG/imagen pasado a `LogoLoader` como logo central |
| `spinnerColor` | `string` | `'#60A5FA'` | No | Color del trazo del anillo SVG en `LogoLoader` |
| `text` | `string` | `undefined` | No | Texto debajo del logo, en un color oscuro; el loader del logo se reduce en pantallas bajas para hacerle sitio. Sustituye al texto para lectores de pantalla |

## Variables CSS

`Loader` no usa variables CSS. La animación de fade se basa en las utilidades de opacidad de Tailwind y la animación del anillo SVG está definida en `src/css/loader.css`:

| Clase | Animación |
|---|---|
| `animate-spin-slow` | Rotación 360°, 2.2 s, lineal, infinita |

Cuando el usuario pide movimiento reducido (`prefers-reduced-motion: reduce`), el anillo permanece quieto y el logo pulsa lentamente en opacidad.

## Accesibilidad

- El overlay tiene `role="status"` y, sin `text`, un texto "Caricamento..." solo para lectores de pantalla; el logo y el anillo están ocultos para ellos.
- Con `NewLogoLoader` el role se mantiene, pero no se añade ningún texto: pon uno en tu componente si no muestra ninguno.

## Uso

```jsx
import { Loader } from 'thecore-auth';
import MyLogo from './assets/MyLogo.svg?react';

// Coloca una vez en la raíz de la app, dentro de LoadingProvider
function App({ children }) {
  return (
    <LoadingProvider>
      <Loader
        Logo={MyLogo}
        spinnerColor="#6366f1"
        containerSize="h-[300px] w-[300px]"
        moreGradients={[
          'bg-gradient-to-br from-indigo-500 via-purple-400 to-pink-300',
        ]}
      />
      {children}
    </LoadingProvider>
  );
}
```

### Reemplazar toda el área del logo

```jsx
function CustomSpinner() {
  return <div className="h-20 w-20 rounded-full border-4 border-white animate-spin" />;
}

<Loader NewLogoLoader={CustomSpinner} />
```

### Extender la paleta de gradientes

```jsx
<Loader
  moreGradients={[
    'bg-gradient-to-br from-rose-400 via-orange-300 to-yellow-200',
    'bg-gradient-to-br from-teal-300 via-cyan-400 to-sky-500',
  ]}
  Logo={MyLogo}
/>
```

## Notas

- El gradiente se elige aleatoriamente al montar usando `Math.random()` — cada recarga de página puede mostrar un gradiente diferente.
- La duración del fade-out (300 ms) está hardcoded: el overlay se elimina de la página 300 ms después de que termina la carga, sea cual sea la transición que defina `overlayStyle`. Una transición más larga en `overlayStyle` se corta a los 300 ms; una más corta termina antes de que se elimine el overlay.
- Como `Loader` no renderiza nada mientras no hay nada cargando, puede permanecer montado en la raíz de la app, sin el guard `isLoading && <Loader />`; un guard lo elimina de inmediato, sin el fade-out, y además lo oculta durante el autologin, que no activa `isLoading`.
- Durante el fade-out el overlay ya no recibe clics: llegan a la página que hay debajo.
- El logo llena el anillo y se recorta en círculo. La paleta azul y el anillo azul son los valores por defecto de `Loader` usado directamente; la pantalla de carga de `PackageRoutes` tiene [unos cálidos](../routing/PackageRoutes.md#pantalla-de-carga).
- `Loader` está diseñado para el flujo de carga inicial de autenticación/login. Para spinners en-página usa `Loading` o `LoadingComponent`.
- `customLoginTimeout` de `ConfigContext` está listado como dependencia del effect para permitir que la app host resetee el ciclo del loader; no controla directamente el timeout.
