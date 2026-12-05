# AuthPage

> [English](../../middlewares/AuthPage.md) | [Italiano](../../it/middlewares/AuthPage.md)

## Descripción general

`AuthPage` es un middleware guard de rutas. Protege las rutas privadas verificando el estado de autenticación desde `AuthContext`:

- Si la verificación de autenticación está pendiente (`isAuthenticated === null`), no renderiza nada y espera.
- Si el usuario está autenticado, renderiza sus `children` si se proporcionan, y en caso contrario el outlet anidado (`<Outlet />`).
- Si el usuario no está autenticado, redirige a `"/"` (página de login) y muestra una alerta `danger` — a menos que esté configurado el auto-login.

Úsalo como ruta de layout (`<Route element={<AuthPage />}>`, que renderiza la ruta hija correspondiente mediante `<Outlet />`) o como wrapper (`<AuthPage><Dashboard /></AuthPage>`, que renderiza los `children`).

## Importación

`AuthPage` es cableado automáticamente por `PackageRoutes`. La importación directa solo es necesaria para árboles de rutas completamente personalizados.

```js
import { AuthPage } from 'thecore-auth';
```

## Props

| Prop | Tipo | Por defecto | Descripción |
|------|------|-------------|-------------|
| `children` | `ReactNode` | — | Contenido mostrado a un usuario autenticado. Si es `undefined` o `null`, `AuthPage` renderiza `<Outlet />` en su lugar. Nunca se muestra mientras la verificación de autenticación está pendiente ni a un usuario no autenticado. |

## Uso

### Por defecto (vía `PackageRoutes`)

`PackageRoutes` envuelve automáticamente todas las rutas privadas con `AuthPage`. No se requiere configuración explícita.

### Árbol de rutas personalizado

```jsx
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthPage } from 'thecore-auth';
import Dashboard from './pages/Dashboard';
import Settings from './pages/Settings';
import Login from './pages/Login';

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Públicas */}
        <Route path="/" element={<Login />} />

        {/* Protegidas — todas las rutas anidadas requieren autenticación */}
        <Route element={<AuthPage />}>
          <Route path="/dashboard/:id" element={<Dashboard />} />
          <Route path="/settings/:id" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
```

### Con un proveedor adicional

```jsx
<Route element={
  <MyAppProvider>
    <AuthPage />
  </MyAppProvider>
}>
  <Route path="/dashboard/:id" element={<Dashboard />} />
</Route>
```

`PackageRoutes` gestiona esto automáticamente mediante las props `privateProvider` y `customProvider`.

### Como wrapper

```jsx
<Route path="/dashboard/:id" element={<AuthPage><Dashboard /></AuthPage>} />
```

Cuando se proporcionan `children`, estos ocupan el lugar de cualquier ruta anidada: usa una forma u otra en la misma ruta.

## Notas

- La guardia `isAuthenticated === null` previene un flash de redirección mientras el token se valida de forma asíncrona al cargar la página.
- La alerta `danger` para acceso no autorizado se suprime cuando `autoLogin` está activo en `ConfigContext`, porque el flujo de auto-login gestiona su propio estado de error. Con el fallback de login con credenciales, una vez que el usuario ha iniciado sesión mediante el formulario (`isCredentialLogin` de `useAuth()`), la alerta se muestra como sin auto-login.
- `AuthPage` no verifica derechos de administrador. Usa `AuthAdmin` para el control de acceso basado en roles.
