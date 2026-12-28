# PackageRoutes

> [English](../../routing/PackageRoutes.md) | [Italiano](../../it/routing/PackageRoutes.md)

## Descripción general

`PackageRoutes` es el punto de entrada principal del paquete `thecore-auth`. Monta el árbol de rutas completo — rutas públicas, rutas privadas protegidas y la capa de layout — en un único `<Routes>`. Internamente:

- lee las rutas públicas y privadas inyectadas desde `RouteContext`
- lee la configuración en tiempo de ejecución desde `ConfigContext`
- establece el favicon del navegador mediante la prop `pathImg`
- actualiza el `<title>` de la página mediante `UsePageTitle`
- construye la capa de layout (`DefaultLayout`, un elemento personalizado o `null`)
- envuelve las rutas privadas con `AuthPage` y proveedores opcionales adicionales
- muestra `ErrorPage` en una URL que no coincide con ninguna ruta

## Importación

```js
import { PackageRoutes } from 'thecore-auth';
```

## Props

| Nombre | Tipo | Por defecto | Requerido | Descripción |
|--------|------|-------------|-----------|-------------|
| `logoImg` | `React.ComponentType` | SVG integrado | No | Logo renderizado en la página de login y en la [pantalla de carga](#pantalla-de-carga) |
| `loginProps` | `object` | `undefined` | No | Props pasadas a [`Login`](../pages/Login.md#props) en la ruta `/`: opciones visuales y `AutoLoginFallback`. Un `Logo` incluido en él se ignora: el logo proviene de `logoImg` |
| `loaderProps` | `object` | `undefined` | No | Aspecto de la [pantalla de carga](#pantalla-de-carga): las props de [`Loader`](../components/Loader.md#props) |
| `pathImg` | `string` | Icono MyWarehouse del paquete (incluido como data URI) | No | URL escrita en `<link rel="icon">` al montar; se omite cuando la página host no tiene ese link |
| `firstPrivateElement` | `ReactElement` | `<Dashboard />` | No | Componente renderizado en la primera ruta privada |
| `globalLayout` | `ReactElement \| 'none'` | `DefaultLayout` | No | Override del shell de layout. Pasa `'none'` para eliminarlo |
| `isMain` | `boolean` | `true` | No | Reenviado a `DefaultLayout`. Envuelve el outlet en `<main>` cuando es `true` |
| `headerComponent` | `ReactElement` | `null` | No | Header renderizado encima del outlet |
| `showHeaderOnLogin` | `boolean` | `false` | No | Muestra el header en la página de login (`/`) |
| `headerExcludedRoutes` | `string[]` | `[]` | No | Patrones de ruta donde se oculta el header |
| `footerComponent` | `ReactElement` | `null` | No | Footer renderizado debajo del outlet |
| `showFooterOnLogin` | `boolean` | `false` | No | Muestra el footer en la página de login |
| `footerExcludedRoutes` | `string[]` | `[]` | No | Patrones de ruta donde se oculta el footer |
| `privateProvider` | `ReactElement` | `undefined` | No | Proveedor adicional que envuelve el outlet privado (capa más externa) |
| `customProvider` | `ReactElement` | `undefined` | No | Proveedor adicional que envuelve `AuthPage` (capa interna) |
| `promptComponent` | `ReactElement` | `null` | No | Componente de prompt de instalación PWA, renderizado cuando `pwa.customPrompt` está habilitado en la config |

## Uso

```jsx
import { PackageRoutes } from 'thecore-auth';
import AppHeader from './components/AppHeader';
import AppFooter from './components/AppFooter';
import HomeDashboard from './pages/HomeDashboard';
import Logo from './assets/logo.svg?react';

function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      pathImg="/assets/logo.svg"
      firstPrivateElement={<HomeDashboard />}
      headerComponent={<AppHeader />}
      showHeaderOnLogin={false}
      headerExcludedRoutes={['/maintenance']}
      footerComponent={<AppFooter />}
      showFooterOnLogin={false}
    />
  );
}

export default App;
```

### Opciones de la página de login

`loginProps` cambia el fondo, la tarjeta y el layout de la página de login sin declarar tu propia ruta. Los valores están en [Opciones visuales](../pages/Login.md#opciones-visuales).

```jsx
<PackageRoutes
  logoImg={Logo}
  loginProps={{
    backgroundSrc: '/images/warehouse.jpg',
    cardVariant: 'glass',
    AutoLoginFallback: MyAutoLoginError,
  }}
/>
```

### Pantalla de carga

Toda carga a pantalla completa (login, autologin, `setIsLoading`, `showLoadingFor`) muestra `logoImg` en un anillo giratorio, sin que haya que pasar nada. El logo llena el anillo y se recorta en círculo: uno cuadrado con algo de margen alrededor del dibujo es el que mejor queda, y los extremos de uno ancho se cortan ligeramente. Un PNG nunca se distorsiona; un SVG necesita un `viewBox`. En el layout por defecto el loader desaparece con fade-out cuando termina la carga, y mientras tanto la página de debajo es visible y recibe los clics.

`loaderProps` cambia su aspecto. Acepta las props de [`Loader`](../components/Loader.md#props), con dos valores por defecto propios, tomados del icono del paquete: ocho gradientes suaves de rojo a amarillo, sobre blanco, y un anillo naranja (`#f56907`). Con un logo de otros colores, pasa gradientes que combinen con él: `gradients` reemplaza la lista, `moreGradients` la amplía, y se elige uno al azar en cada carga de página. `Logo` sustituye a `logoImg`.

```jsx
<PackageRoutes
  logoImg={Logo}
  loaderProps={{
    spinnerColor: '#60A5FA',
    gradients: [
      'bg-gradient-to-br from-blue-500 via-blue-400 to-blue-200',
      'bg-gradient-to-br from-cyan-200 via-blue-300 to-blue-500',
    ],
  }}
/>
```

Un gradiente con colores transparentes necesita una base, como `bg-white`, o la página se ve a través.

- `text` o `children` de las loading props aparecen debajo del logo. Las opciones que dan estilo al spinner (`spinner`, `spinnerStyle`, `textStyle`, `containerStyle`, `overrideStyle`) se ignoran.
- Un componente de carga tuyo, pasado como `defaultComponent` de `LoadingProvider` o con `setLoadingComponent`, siempre tiene prioridad.
- Con `globalLayout="none"` el paquete muestra el loader solo durante el autologin; una página puede seguir renderizando [`Loading`](../components/Loading.md). Ahí, y en un layout tuyo que renderice `Loading`, desaparece sin el fade-out.

### Conservar el spinner

Pasa el spinner como tu componente de carga. Este tiene el mismo aspecto que el que el paquete muestra en tus propias rutas, y respeta todas las opciones de las loading props:

```jsx
import { LoadingProvider, LoadingComponent, useLoading } from 'thecore-auth';

const SpinnerLoading = () => {
  const { loadingProps } = useLoading();
  const { containerStyle = '', spinnerStyle = '', textStyle = '', overrideStyle } = loadingProps;

  return (
    <LoadingComponent
      {...loadingProps}
      overrideStyle={{
        container: `fixed top-0 bottom-0 left-0 right-0 flex items-center justify-center bg-loading-bg z-[999] ${containerStyle}`,
        spinner: `text-[20rem] relative animate-spin text-spinner ${spinnerStyle}`,
        text: `text-white text-2xl select-none absolute ${textStyle}`,
        ...overrideStyle,
      }}
    />
  );
};

<LoadingProvider defaultComponent={<SpinnerLoading />}>{/* tu app */}</LoadingProvider>
```

No pases `<Loading />` directamente: se renderizaría a sí mismo sin fin.

### Con proveedores personalizados

```jsx
import { ThemeProvider } from './contexts/ThemeContext';
import { PermissionProvider } from './contexts/PermissionContext';

function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      privateProvider={<ThemeProvider />}
      customProvider={<PermissionProvider />}
      firstPrivateElement={<HomeDashboard />}
    />
  );
}
```

El orden de anidamiento para las rutas privadas es:
`privateProvider > customProvider > AuthPage > Outlet`

## Notas

- `PackageRoutes` debe renderizarse dentro de un `<BrowserRouter>` de React Router (o equivalente) y dentro del stack de contextos de `thecore-auth` (ver `ConfigProvider`, `AuthProvider`, etc.).
- El árbol de rutas públicas está enraizado en `"/"`. El de rutas privadas está enraizado en `firstPrivatePath` (de `ConfigContext`) con el segmento `:id` final.
- Una URL que no coincide con ninguna ruta muestra `ErrorPage` con el mensaje "Pagina non trovata", dentro del layout, a cualquier usuario, autenticado o no. Una ruta `"*"` propia de la app host, pública o privada, tiene prioridad.
- El favicon se actualiza solo si el `index.html` de la página host declara un `<link rel="icon">`; si no lo hay, las rutas se renderizan con normalidad y no se añade ningún link. Un `pathImg` vacío mantiene el favicon de la página host. Sin `pathImg`, el favicon es el icono MyWarehouse del paquete, incrustado en el bundle como data URI: la app host no necesita una copia del archivo.
- La ruta índice muestra siempre `Login`; cambia su aspecto con `loginProps`.
- `globalLayout="none"` deshabilita `Loading` (excepto durante el autologin), `Alert`, `Modal` y `Toaster` a menos que los cablee manualmente.
