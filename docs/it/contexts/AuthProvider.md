# AuthProvider / useAuth

> 🇬🇧 [English](../../contexts/AuthProvider.md) | 🇪🇸 [Español](../../es/contexts/AuthProvider.md)

## Panoramica

`AuthProvider` è il contesto di autenticazione centrale di `thecore-auth`. Gestisce il ciclo di vita della sessione JWT: login, logout, scadenza del token, rinnovo tramite heartbeat e auto-login con un backend token. Dipende da `ConfigProvider`, `LoadingProvider` e `AlertProvider`.

---

## Setup

Inserire `AuthProvider` all'interno di `ConfigProvider`, `LoadingProvider` e `AlertProvider`, e dentro un contesto React Router (usa `useNavigate` internamente). Usando `PackageRoutes`, l'annidamento corretto è già gestito.

```jsx
import { BrowserRouter } from 'react-router-dom';
import {
  ConfigProvider,
  AlertProvider,
  LoadingProvider,
  AuthProvider,
} from 'thecore-auth';

function App() {
  return (
    <BrowserRouter>
      <ConfigProvider>
        <AlertProvider>
          <LoadingProvider>
            <AuthProvider>
              {/* la tua app */}
            </AuthProvider>
          </LoadingProvider>
        </AlertProvider>
      </ConfigProvider>
    </BrowserRouter>
  );
}
```

### Props

| Prop | Tipo | Descrizione |
|---|---|---|
| `children` | `ReactNode` | La tua app |
| `getAxiosErrorMessage` | `(status: number, error: AxiosError) => string \| null \| undefined` | Opzionale. Decide il testo di ogni alert di errore axios, comprese le richieste del pacchetto stesso (login, heartbeat, autologin). Una stringa non vuota viene mostrata così com'è; `undefined` mantiene il testo di `config.json` per quello status; `null` o `''` non mostra alcun alert. Senza la prop, gli alert non cambiano |
| `getSessionExpiredMessage` | `() => string \| null \| undefined` | Opzionale. Decide il testo dell'alert di sessione scaduta, mostrato quando termina una sessione in scadenza. Una stringa non vuota viene mostrata così com'è; `undefined` mantiene `Sessione scaduta`; `null` o `''` non mostra alcun alert (il logout avviene comunque). Senza la prop, l'alert non cambia |

```jsx
<AuthProvider
  getAxiosErrorMessage={(status, error) =>
    status === 401 ? t('errors.sessionExpired') : undefined
  }
  getSessionExpiredMessage={() => t('errors.sessionExpired')}
>
  {/* la tua app */}
</AuthProvider>
```

---

## API dell'hook

```js
const auth = useAuth();
```

| Valore | Tipo | Descrizione |
|---|---|---|
| `isAuthenticated` | `boolean \| null` | `null` durante il controllo iniziale, `true` se autenticato, `false` altrimenti |
| `setIsAuthenticated` | `(value: boolean) => void` | Imposta direttamente lo stato di autenticazione |
| `autoLoginError` | `Error \| null` | Valorizzato quando l'auto-login con `backendToken` fallisce |
| `login` | `(e?: Event, formData: object) => Promise<void>` | Invia le credenziali; in caso di successo naviga verso `firstPrivatePath` |
| `logout` | `() => void` | Svuota lo storage e imposta `isAuthenticated` a `false` |
| `createAxiosInstances` | `(onUnauthorized?, onNotFound?, onGenericError?) => Promise<AxiosInstance>` | Restituisce un'istanza Axios configurata con interceptor sugli errori |
| `fetchHeartbeat` | `() => Promise<void>` | Chiama l'endpoint heartbeat e aggiorna il token |
| `getTokenExpiry` | `(token?: string) => number \| undefined` | Decodifica il JWT e restituisce i millisecondi alla scadenza meno `timeDeducted` |
| `checkTokenValidity` | `(token: string) => boolean` | Restituisce `true` se il token è presente e non scaduto |
| `fetchUser` | `(token: string) => Promise<void>` | Recupera i dati utente con il token fornito (usato per l'auto-login) |
| `handleLoad` | `() => void` | Valida il token memorizzato al ricaricamento della pagina |

---

## Utilizzo

```jsx
import { useAuth } from 'thecore-auth';

function Dashboard() {
  const { isAuthenticated, logout, createAxiosInstances } = useAuth();

  const fetchData = async () => {
    // createAxiosInstances restituisce un'istanza Axios preconfigurata
    // con header di autorizzazione e interceptor sugli errori
    const axios = await createAxiosInstances();
    const res = await axios.get('/api/data');
    console.log(res.data);
  };

  if (isAuthenticated === null) return <p>Caricamento...</p>;
  if (!isAuthenticated) return <p>Non autenticato</p>;

  return (
    <div>
      <button onClick={fetchData}>Recupera dati</button>
      <button onClick={logout}>Logout</button>
    </div>
  );
}
```

---

## Note

- `isAuthenticated` parte come `null` (non `false`) per distinguere "non ancora verificato" da "verificato e non autenticato". Gestire il caso `null` prima di mostrare UI protette.
- L'auto-login viene attivato quando `autoLogin: true` in `config.json` e `isAuthenticated` è `false`. Il `backendToken` deve essere impostato nella config.
- Quando `infiniteSession: true`, `fetchHeartbeat` viene chiamato a intervalli prima della scadenza del token per ottenerne uno nuovo senza re-login.
- Quando `autoLoginError` è valorizzato (auto-login fallito), l'effetto di auto-login non ritenta — renderizzare `DefaultAutoLoginFallback` o una pagina di fallback personalizzata.
- `createAxiosInstances` accetta callback opzionali: `onUnauthorized` ha come default `logout`.
- **Rinnovo del token dalla risposta** (`renewTokenFromResponse: true` in `config.json`, disattivato di default): ogni risposta 2xx di un'istanza creata da `createAxiosInstances` che porta un nuovo token di sessione nell'header `Token` sostituisce il token corrente tramite lo stesso setter usato da `login()`, quindi stato di autenticazione, `localStorage` e timer della sessione in scadenza lo seguono: la sessione dura finché l'utente continua a usare l'app. Funziona con entrambi i tipi di sessione; con `infiniteSession: true` ogni rinnovo riarma anche l'intervallo dell'heartbeat. L'header viene ignorato quando non è memorizzato alcun token di sessione (la risposta di `login()`, le risposte che arrivano dopo un logout), con l'autologin (il backend token non viene mai sostituito), quando contiene il token corrente e quando non è un JWT decodificabile con un `exp` futuro (nessun logout; un warning in console solo con `tokenLog: true`). Un `401` esegue comunque il logout. Il backend deve esporre l'header tramite CORS (`Access-Control-Expose-Headers: Token`), altrimenti il browser lo nasconde e nulla viene rinnovato.
- **Testi degli errori axios da codice** (prop `getAxiosErrorMessage`): chiamata con lo status e l'errore axios completo ogni volta che un'istanza creata da `createAxiosInstances` mostra un alert di errore, quindi un cambio di lingua a runtime si vede nell'alert successivo, anche su un'istanza creata prima. Il valore restituito è il testo dell'alert così com'è (senza suffisso dello status); `undefined` ripiega sul testo di `config.json` (`unauthorized` per `401`, `notFound` per `404`, `defaultMessage` + status + `data.error` negli altri casi); `null` o `''` non mostra alcun alert. In ogni caso `onUnauthorized` / `onNotFound` / `onGenericError` vengono eseguiti, un `401` rimuove comunque il token e la promise viene comunque rigettata.
- **Testo dell'alert di sessione scaduta da codice** (prop `getSessionExpiredMessage`): chiamata senza argomenti ogni volta che l'alert di sessione scaduta sta per essere mostrato, cioè quando il timer della sessione in scadenza esegue il logout dell'utente (`infiniteSession: false`), quindi un cambio di lingua a runtime si vede nell'alert successivo. Il valore restituito è il testo dell'alert così com'è; `undefined` ripiega su `Sessione scaduta`; `null` o `''` non mostra alcun alert. Il logout avviene in ogni caso. L'alert del token non valido (`Token non valido`) e gli alert di errore axios non sono interessati.
