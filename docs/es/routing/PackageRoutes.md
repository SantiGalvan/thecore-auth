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
| `loaderProps` | `object` | `undefined` | No | Colores y texto de la [pantalla de carga](#pantalla-de-carga): `gradients`, `spinnerColor`, `text` |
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

Toda carga a pantalla completa (login, autologin, `setIsLoading`, `showLoadingFor`) muestra [`Loader`](../components/Loader.md) con el logo de la página de login, `logoImg`: no hay que pasar nada. Por defecto los colores siguen el icono del paquete: ocho gradientes suaves en tonos de naranja, uno elegido al azar, y un anillo naranja claro.

`loaderProps` los cambia:

| Clave | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `gradients` | `string[]` | ocho gradientes con los colores del icono del paquete | Clases de fondo, una elegida al azar |
| `spinnerColor` | `string` | `'#ffb861'` | Color del anillo. El valor por defecto destaca sobre un logo que llena el círculo; con un logo ancho o claro pasa uno más oscuro |
| `text` | `string` | ninguno | Texto debajo del logo, en un color oscuro. Sin él no se escribe nada |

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

- El logo llena el anillo y se recorta en círculo: los extremos de un logo ancho se cortan ligeramente. Un SVG necesita un `viewBox`.
- Las loading props (`setLoadingProps`, `showLoadingFor(ms, props)`) son del spinner: este loader las ignora, textos incluidos.
- Un componente de carga tuyo, pasado como `defaultComponent` de `LoadingProvider` o con `setLoadingComponent`, siempre tiene prioridad.

### Conservar el spinner

Pasa el spinner como tu componente de carga:

```jsx
import { LoadingProvider, LoadingComponent, useLoading } from 'thecore-auth';

const SpinnerLoading = () => {
  const { loadingProps } = useLoading();

  return (
    <LoadingComponent
      {...loadingProps}
      overrideStyle={{
        container: 'fixed top-0 bottom-0 left-0 right-0 flex items-center justify-center bg-loading-bg z-[999]',
        spinner: 'text-[20rem] relative animate-spin text-spinner',
        text: 'text-white text-2xl select-none absolute',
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
