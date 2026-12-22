# AppHeader

> [English](../../../docs/en/components/AppHeader.md) | [Versión española](../../es/components/AppHeader.md)

## Panoramica

`AppHeader` è la barra superiore di un'app host: un logo, il titolo della pagina e, in modo opzionale, i pulsanti di logout e indietro. Tutto è guidato dalle props; non disegna alcun logo proprio.

Si nasconde da solo mentre lo stato di caricamento globale è attivo. In una sessione con backend token non mostra mai il pulsante di logout, qualunque cosa dicano le props (vedi **Note**).

## Import

```jsx
import { AppHeader } from 'thecore-auth';
```

## Props

| Nome | Tipo | Default | Obbligatorio | Descrizione |
|---|---|---|---|---|
| `Logo` | `React component` | `undefined` | — | Componente (per esempio un import SVG) renderizzato come logo, con la classe `header-logo-size`. Ha priorità su `logo`. |
| `logo` | `string` | `undefined` | — | URL di un'immagine renderizzata come logo (`alt="Logo"`). Usato quando `Logo` non è un componente. Se non c'è nessuno dei due, non viene disegnato alcun logo. |
| `title` | `ReactNode` | `undefined` | — | Titolo della pagina. In assenza, usa il `title` della route corrente in `configRoutes`, poi `firstPrivateTitle` (da `useConfig`). |
| `showLogout` | `boolean` | `false` | — | Mostra il pulsante di logout, tranne in una sessione con backend token. |
| `showBack` | `boolean` | `false` | — | Mostra il pulsante indietro, che torna di un passo nella cronologia del browser. |
| `logoutMessage` | `string` | `"Hai effettuato il logout"` | — | Testo dell'alert info mostrato dopo il logout. |
| `logoutLabel` | `string` | `"Logout"` | — | Nome accessibile del pulsante di logout. |
| `backLabel` | `string` | `"Indietro"` | — | Nome accessibile del pulsante indietro. |

## Variabili CSS

| Variabile | Default | Descrizione |
|---|---|---|
| `--header-height` | `60px` | Altezza della barra header |
| `--width-logo-size` | `48px` | Larghezza del logo nell'header |

## Utilizzo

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

## Note

- **Sessione con backend token**: in un'installazione con autologin (`autoLogin: true`) il pulsante di logout non viene mai renderizzato, perché uscire porterebbe solo a un autologin immediato. Dopo un login tramite il fallback con login da credenziali (`isCredentialLogin` da `useAuth`) la sessione è dell'utente stesso, e il pulsante compare quando `showLogout` lo richiede. Le props non possono scavalcare questa regola.
- Il logout chiama `logout()` di `useAuth` e mostra un alert `info` con `logoutMessage`.
- Il pulsante indietro chiama `navigate(-1)` di React Router.
- Un componente `Logo` viene renderizzato così com'è, quindi il nome lo fornisce lui; un'immagine da URL `logo` ha nome `Logo`.
- Richiede `AuthProvider`, `AlertProvider`, `ConfigProvider`, `LoadingProvider` e un router nell'albero dei componenti.
- Sostituisce il [`Header`](./SpotRfidHeader.md) deprecato, che viene rimosso in 1.0.0.
