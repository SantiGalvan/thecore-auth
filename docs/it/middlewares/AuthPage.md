# AuthPage

> [English](../../middlewares/AuthPage.md) | [Español](../../es/middlewares/AuthPage.md)

## Panoramica

`AuthPage` è un middleware guard per le rotte. Protegge le rotte private verificando lo stato di autenticazione da `AuthContext`:

- Se il controllo di autenticazione è ancora in corso (`isAuthenticated === null`), non renderizza nulla e attende.
- Se l'utente è autenticato, renderizza i suoi `children` se presenti, altrimenti l'outlet annidato (`<Outlet />`).
- Se l'utente non è autenticato, reindirizza a `"/"` (pagina di login) e mostra un alert `danger` — a meno che non sia configurato l'auto-login.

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
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthPage } from 'thecore-auth';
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
- L'alert `danger` per accesso non autorizzato viene soppresso quando `autoLogin` è attivo in `ConfigContext`, perché il flusso di auto-login gestisce il proprio stato di errore. Con il fallback con login da credenziali, una volta che l'utente ha effettuato l'accesso tramite il form (`isCredentialLogin` da `useAuth()`), l'alert viene mostrato come senza auto-login.
- `AuthPage` non verifica i diritti di amministratore. Usa `AuthAdmin` per il controllo degli accessi basato su ruolo.
