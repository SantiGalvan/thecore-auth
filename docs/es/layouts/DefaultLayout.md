# DefaultLayout

> [English](../../layouts/DefaultLayout.md) | [Italiano](../../it/layouts/DefaultLayout.md)

## Descripción general

`DefaultLayout` es el shell de layout renderizado alrededor de cada ruta en `PackageRoutes`. Incorpora la siguiente infraestructura de UI por encima y por debajo del outlet de ruta:

- **Prompt de instalación PWA** — renderizado cuando `pwa.customPrompt` está habilitado en `ConfigContext`
- **Overlay de carga** — gestionado por `LoadingContext`: dentro de `PackageRoutes` el [logo de la página de login](../routing/PackageRoutes.md#pantalla-de-carga), que desaparece con fade-out sobre la página, y con tus propias rutas un spinner
- **Banner de alerta** — gestionado por `AlertContext`
- **Sileo Toaster** — notificaciones toast configuradas mediante `sileoToastConfig` en `ConfigContext`, montado una vez cargada la librería de toasts (ver Notas)
- **Modal** — gestionada por `ModalContext`
- **Header / footer opcionales** — mostrados u ocultados por ruta mediante las props de exclusión

## Importación

```js
import { DefaultLayout } from 'thecore-auth';
```

`DefaultLayout` es utilizado automáticamente por `PackageRoutes`. Impórtalo directamente cuando construyas un árbol de layout personalizado o cuando tu app declare sus propias rutas (ver [Uso de rutas propias](#uso-de-rutas-propias)).

## Props

| Nombre | Tipo | Por defecto | Requerido | Descripción |
|--------|------|-------------|-----------|-------------|
| `isMain` | `boolean` | `true` | No | Cuando es `true`, envuelve el outlet en `<main>` y lo oculta mientras el overlay de carga está activo |
| `headerComponent` | `ReactElement` | `null` | No | Elemento header renderizado encima del outlet |
| `showHeaderOnLogin` | `boolean` | `false` | No | Muestra el header en la ruta de login (`"/"`) |
| `headerExcludedRoutes` | `string[]` | `[]` | No | Patrones de ruta (formato `matchPath` de React Router) donde se suprime el header |
| `footerComponent` | `ReactElement` | `null` | No | Elemento footer renderizado debajo del outlet |
| `showFooterOnLogin` | `boolean` | `false` | No | Muestra el footer en la ruta de login |
| `footerExcludedRoutes` | `string[]` | `[]` | No | Patrones de ruta donde se suprime el footer |
| `promptComponent` | `ReactElement` | `null` | No | Elemento de prompt de instalación PWA, renderizado solo cuando `ConfigContext.pwa.customPrompt` es truthy |

## Uso

`DefaultLayout` es consumido automáticamente por `PackageRoutes`:

```jsx
<PackageRoutes
  headerComponent={<AppHeader />}
  showHeaderOnLogin={false}
  headerExcludedRoutes={['/settings/:id', '/print/*']}
  footerComponent={<AppFooter />}
  footerExcludedRoutes={['/settings/:id']}
  promptComponent={<PwaInstallBanner />}
/>
```

Para construir un shell de layout personalizado, úsalo como override `globalLayout`:

```jsx
const MyLayout = (
  <DefaultLayout
    isMain={false}
    headerComponent={<AdminHeader />}
    showHeaderOnLogin={false}
    footerComponent={<AdminFooter />}
  />
);

<PackageRoutes globalLayout={MyLayout} />
```

## Uso de rutas propias

`DefaultLayout` es el único componente que dibuja las alertas, el overlay de carga, el modal y los toasts de Sileo. Una app anfitriona que declara sus propias rutas en lugar de montar `PackageRoutes` no obtiene ninguno de ellos: `activeAlert` sigue actualizando el estado de la alerta, pero no aparece nada en pantalla, incluidas las alertas que thecore-auth muestra por sí mismo (401, sesión expirada, errores de axios).

**Recomendado:** usa `DefaultLayout` como ruta de layout. Renderiza la ruta coincidente mediante `<Outlet />`:

```jsx
import { Routes, Route, DefaultLayout } from 'thecore-auth';

<Routes>
  <Route element={<DefaultLayout headerComponent={<MyHeader />} />}>
    <Route path="/" element={<MyLogin />} />
    <Route path="/packages" element={<Packages />} />
  </Route>
</Routes>
```

Debe estar dentro del router y dentro de `ConfigProvider`, `LoadingProvider`, `AlertProvider` y `ModalProvider`.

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

Solo se exportan `Alert` y `Loading`. El modal abierto con `useModal()` y los toasts de Sileo que sustituyen a la alerta en móvil y tablet (`sileoToastEnabled: true`) los dibuja únicamente `DefaultLayout`: si los necesitas, usa la configuración recomendada.

## Notas

- La exclusión de rutas usa `matchPath` de React Router — patrones como `'/report/:id'` y `'/admin/*'` son ambos válidos.
- Cuando `isMain` es `false`, el outlet se renderiza como un fragmento simple (sin wrapper `<main>` ni comportamiento hidden-during-loading). Úsalo para dashboards que gestionan su propio estado de carga.
- El componente `Alert` se renderiza una sola vez, fuera de `<main>`: cada `activeAlert` muestra una única alerta, que sigue visible aunque la carga oculte `<main>`.
- La posición de los toasts de Sileo es `"bottom-right"` por defecto si `sileoToastConfig.position` no está establecido en la config.
- La librería de toasts se carga bajo demanda, en un chunk propio. `DefaultLayout` inicia la carga al arrancar cuando `sileoToastEnabled` es `true`; en caso contrario, la carga el primer toast lanzado mediante `useToast`. El viewport de toasts se monta una vez cargada la librería, con la misma posición y opciones de `sileoToastConfig`, y un toast lanzado mientras carga aparece en cuanto está listo. Las PWA deben precachear el chunk adicional como cualquier otro chunk de la build (`vite-plugin-pwa` lo hace por defecto).
