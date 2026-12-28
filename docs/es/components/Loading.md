# Loading

> [English](../../../docs/en/components/Loading.md) | [Versione italiana](../../../docs/it/components/Loading.md)

## Descripción general

`Loading` es el overlay de carga a pantalla completa. Es visible mientras está montado, así que móntalo mientras `isLoading` sea `true`. No acepta props; toda la configuración proviene de `loadingProps` y `loadingComponent` expuestos por `useLoading()`. Lo que muestra, en este orden:

1. `loadingComponent`, cuando está definido.
2. Dentro de [`PackageRoutes`](../routing/PackageRoutes.md#pantalla-de-carga), también en tu propio `globalLayout`: el logo de la página de login en un anillo giratorio.
3. En cualquier otro lugar: un spinner con un texto.

## Importación

```js
import { Loading } from 'thecore-auth';
```

## Props

Este componente **no acepta props**. Toda la configuración se gestiona a través de `LoadingContext`.

Con el logo, solo se aplican `text` y `children`: aparecen debajo de él, sobre un fondo oscuro, y sin ellos solo se muestra el logo. Las demás `loadingProps` dan estilo al spinner y se ignoran.

| Valor del context | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `loadingProps.spinner` | `boolean` | `true` | Si renderizar el ícono spinner |
| `loadingProps.spinnerStyle` | `string` | `undefined` | Clases Tailwind adicionales añadidas al spinner |
| `loadingProps.text` | `string` | `'Caricamento...'` | Texto mostrado en el centro del overlay, o debajo del logo (ahí el valor por defecto es solo para lectores de pantalla) |
| `loadingProps.textStyle` | `string` | `undefined` | Clases Tailwind adicionales añadidas al elemento texto |
| `loadingProps.children` | `ReactNode` | `undefined` | Nodo personalizado renderizado en lugar del texto. Debajo del logo su color de texto por defecto es blanco |
| `loadingProps.containerStyle` | `string` | `undefined` | Clases Tailwind adicionales añadidas al contenedor overlay |
| `loadingProps.overrideStyle` | `object` | `{}` | Anulaciones de clases por slot: `container`, `spinner`, `text` |
| `loadingComponent` | `ReactNode` | `undefined` | Cuando está definido, reemplaza toda la UI predeterminada |

## Variables CSS

| Variable | Por defecto | Descripción |
|---|---|---|
| `--color-loading-bg` | `#4B556366` | Color de fondo del overlay a pantalla completa con el spinner; `#4B5563CC` con [`accessibleLogin`](../pages/Login.md#login-accesible), mientras la página de login está abierta |
| `--color-spinner` | `#fff` | Color del ícono spinner |

## Uso

```jsx
import { LoadingProvider, useLoading, Loading } from 'thecore-auth';

function App({ children }) {
  return (
    <LoadingProvider>
      <AppContent>{children}</AppContent>
      {/* El overlay de carga se coloca a nivel raíz para cubrir todo */}
      <LoadingOverlay />
    </LoadingProvider>
  );
}

function LoadingOverlay() {
  const { isLoading } = useLoading();
  return isLoading && <Loading />;
}

// Activa el loading desde cualquier componente del árbol
function DataFetcher() {
  const { setIsLoading, setLoadingProps } = useLoading();

  async function fetchData() {
    setLoadingProps({ text: 'Obteniendo datos…', spinner: true });
    setIsLoading(true);
    await api.getData();
    setIsLoading(false);
  }

  return <button onClick={fetchData}>Cargar</button>;
}
```

## Notas

- El overlay tiene `role="status"`, también con `overrideStyle`, así que los lectores de pantalla anuncian su texto. El ícono spinner queda oculto para ellos. Un `loadingComponent` se renderiza tal cual: añade el role tú mismo.
- Las claves de slot de `overrideStyle` son: `container`, `spinner`, `text`. Cuando se establece una clave, se reemplaza toda la cadena de clases predeterminada para ese slot.
- Las clases extra pasadas a través de `spinnerStyle`, `textStyle` y `containerStyle` se **añaden** a los valores predeterminados, mientras que `overrideStyle` los **reemplaza**.
- `loadingComponent` tiene precedencia sobre toda la configuración: cuando es un ReactNode no nulo, el spinner y el texto nunca se renderizan.
- El logo desaparece con fade-out al final de una carga solo en `DefaultLayout`, que lo mantiene montado: `isLoading && <Loading />` lo elimina de inmediato.
- Coloca `<Loading />` en la raíz del árbol de componentes para garantizar que el overlay fijo cubra todo el viewport.
