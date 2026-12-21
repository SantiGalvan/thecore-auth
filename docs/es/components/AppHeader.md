# AppHeader

> [English](../../../docs/en/components/AppHeader.md) | [Versione italiana](../../it/components/AppHeader.md)

## Descripción general

`AppHeader` es la barra superior de una app host: un logo, el título de la página y botones opcionales de logout y retroceso. Todo se gestiona mediante props; no dibuja ningún logo propio.

Se oculta mientras el estado de carga global está activo. En una sesión con backend token nunca muestra el botón de logout, digan lo que digan sus props (véase **Notas**).

## Import

```jsx
import { AppHeader } from 'thecore-auth';
```

## Props

| Nombre | Tipo | Default | Requerido | Descripción |
|---|---|---|---|---|
| `Logo` | `React component` | `undefined` | — | Componente (por ejemplo un import de SVG) renderizado como logo, con la clase `header-logo-size`. Tiene prioridad sobre `logo`. |
| `logo` | `string` | `undefined` | — | URL de una imagen renderizada como logo (`alt="Logo"`). Se usa cuando `Logo` no es un componente. Sin ninguno de los dos, no se dibuja ningún logo. |
| `title` | `ReactNode` | `undefined` | — | Título de la página. Si falta, se usa el `title` de la ruta actual en `configRoutes` y, después, `firstPrivateTitle` (de `useConfig`). |
| `showLogout` | `boolean` | `false` | — | Muestra el botón de logout, salvo en una sesión con backend token. |
| `showBack` | `boolean` | `false` | — | Muestra el botón de retroceso, que vuelve un paso atrás en el historial del navegador. |
| `logoutMessage` | `string` | `"Hai effettuato il logout"` | — | Texto de la alerta info mostrada tras el logout. |
| `logoutLabel` | `string` | `"Logout"` | — | Nombre accesible del botón de logout. |
| `backLabel` | `string` | `"Indietro"` | — | Nombre accesible del botón de retroceso. |

## Variables CSS

| Variable | Default | Descripción |
|---|---|---|
| `--header-height` | `60px` | Altura de la barra del header |
| `--width-logo-size` | `48px` | Ancho del logo dentro del header |

## Uso

```jsx
import { AppHeader, DefaultLayout, useMatch } from 'thecore-auth';
import CompanyLogo from './assets/company-logo.svg?react';

function MyHeader() {
  const onHome = useMatch('home');

  return (
    <AppHeader
      Logo={CompanyLogo}
      showLogout={Boolean(onHome)}
      showBack={!onHome}
      logoutMessage="You signed out"
      logoutLabel="Sign out"
      backLabel="Back"
    />
  );
}

<DefaultLayout headerComponent={<MyHeader />} />
```

## Notas

- **Sesión con backend token**: en una instalación con autologin (`autoLogin: true`) el botón de logout nunca se renderiza, porque cerrar sesión solo llevaría a un autologin inmediato. Tras un login mediante el fallback de login con credenciales (`isCredentialLogin` de `useAuth`) la sesión es del propio usuario y el botón aparece cuando `showLogout` lo pide. Las props no pueden anular esta regla.
- El logout llama a `logout()` de `useAuth` y muestra una alerta `info` con `logoutMessage`.
- El botón de retroceso llama a `navigate(-1)` de React Router.
- Un componente `Logo` se renderiza tal cual, así que él mismo aporta el nombre; una imagen con URL `logo` se llama `Logo`.
- Requiere `AuthProvider`, `AlertProvider`, `ConfigProvider`, `LoadingProvider` y un router en el árbol.
- Sustituye al [`Header`](./SpotRfidHeader.md) obsoleto, que se elimina en la 1.0.0.
