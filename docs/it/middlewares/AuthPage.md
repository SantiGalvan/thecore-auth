# AuthPage

> [English](../../middlewares/AuthPage.md) | [Español](../../es/middlewares/AuthPage.md)

## Panoramica

`AuthPage` è un middleware guard per le rotte. Protegge le rotte private verificando lo stato di autenticazione da `AuthContext`:

- Se il controllo di autenticazione è ancora in corso (`isAuthenticated === null`), non renderizza nulla e attende.
- Se l'utente è autenticato, renderizza i suoi `children` se presenti, altrimenti l'outlet annidato (`<Outlet />`).
- Se l'utente non è autenticato, reindirizza a `"/"` (pagina di login), senza alert.

Usalo come rotta di layout (`<Route element={<AuthPage />}>`, che renderizza la rotta figlia corrispondente tramite `<Outlet />`) oppure come wrapper (`<AuthPage><Dashboard /></AuthPage>`, che renderizza i `children`).

## Import

`AuthPage` viene cablato automaticamente da `PackageRoutes`. L'import diretto è necessario solo per alberi di routing completamente personalizzati.

```js
import { AuthPage } from 'thecore-auth';
```

## Props

| Prop | Tipo | Default | Descrizione |
|------|------|---------|-------------|
| `children` | `ReactNode` | — | Contenuto mostrato a un utente autenticato. Se `undefined` o `null`, `AuthPage` renderizza invece `<Outlet />`. Non viene mai mostrato mentre il controllo di autenticazione è in corso né a un utente non autenticato. |

## Utilizzo

### Default (via `PackageRoutes`)

`PackageRoutes` avvolge automaticamente tutte le rotte private con `AuthPage`. Non è necessaria alcuna configurazione esplicita.

### Albero di routing personalizzato

```jsx
import { BrowserRouter, Routes, Route, AuthPage } from 'thecore-auth';
import Dashboard from './pages/Dashboard';
import Settings from './pages/Settings';
import Login from './pages/Login';

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Pubbliche */}
        <Route path="/" element={<Login />} />

        {/* Protette — tutte le rotte annidate richiedono autenticazione */}
        <Route element={<AuthPage />}>
          <Route path="/dashboard/:id" element={<Dashboard />} />
          <Route path="/settings/:id" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
```

### Con un provider aggiuntivo

```jsx
<Route element={
  <MyAppProvider>
    <AuthPage />
  </MyAppProvider>
}>
  <Route path="/dashboard/:id" element={<Dashboard />} />
</Route>
```

`PackageRoutes` gestisce questo automaticamente tramite le props `privateProvider` e `customProvider`.

### Come wrapper

```jsx
<Route path="/dashboard/:id" element={<AuthPage><Dashboard /></AuthPage>} />
```

Quando vengono passati i `children`, questi prendono il posto di qualsiasi rotta annidata: usa l'una o l'altra forma sulla stessa rotta.

## Note

- La guardia `isAuthenticated === null` previene un flash di redirect mentre il token viene validato in modo asincrono al caricamento della pagina.
- `AuthPage` non mostra alcun alert quando reindirizza. Una sessione scaduta, o rifiutata dal server con un 401, ha già il suo alert (per il 401, il testo di `axiosErrors.unauthorized`): vedi [AuthProvider](../contexts/AuthProvider.md).
- `AuthPage` non verifica i diritti di amministratore. Usa `AuthAdmin` per il controllo degli accessi basato su ruolo.
