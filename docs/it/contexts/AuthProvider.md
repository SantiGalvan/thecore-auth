# AuthProvider / useAuth

> 🇬🇧 [English](../../contexts/AuthProvider.md) | 🇪🇸 [Español](../../es/contexts/AuthProvider.md)

## Panoramica

`AuthProvider` è il contesto di autenticazione centrale di `thecore-auth`. Gestisce il ciclo di vita della sessione JWT: login, logout, scadenza del token, rinnovo tramite heartbeat e auto-login con un backend token. Dipende da `ConfigProvider`, `LoadingProvider` e `AlertProvider`.

---

## Setup

Inserire `AuthProvider` all'interno di `ConfigProvider`, `LoadingProvider` e `AlertProvider`, e dentro un contesto React Router (usa `useNavigate` internamente). Usando `PackageRoutes`, l'annidamento corretto è già gestito.

```jsx
import { BrowserRouter } from 'thecore-auth';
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
| `getSessionExpiredMessage` | `() => string \| null \| undefined` | Opzionale. Decide il testo dell'alert di sessione scaduta, mostrato quando una sessione termina perché scaduta (timer della sessione in scadenza, token di sessione memorizzato già scaduto al ricaricamento, heartbeat senza token di sessione). Una stringa non vuota viene mostrata così com'è; `undefined` mantiene `Sessione scaduta`; `null` o `''` non mostra alcun alert (il logout avviene comunque). Senza la prop, l'alert non cambia |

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
| `retryAutoLogin` | `() => void` | Dopo un auto-login fallito, lo esegue di nuovo senza ricaricare la pagina: azzera `autoLoginError` (e `isCredentialLogin`) e invia una nuova richiesta di auto-login. Non fa nulla quando `autoLogin` è disattivato, una richiesta di auto-login è in corso o l'utente è autenticato |
| `isCredentialLogin` | `boolean` | Con `autoLogin` e `autoLoginCredentialFallback` attivi: `true` dopo che l'utente accede tramite il form, o ricarica la pagina con un token di sessione memorizzato, fino al successivo `retryAutoLogin()`. Altrimenti sempre `false` |
| `login` | `(e?: Event, formData: object) => Promise<boolean>` | Invia le credenziali; in caso di successo naviga verso `firstPrivatePath`. Si risolve con `true` quando l'utente è stato autenticato, con `false` quando la richiesta è fallita o la risposta non conteneva un token di sessione; la promise non viene mai rifiutata. L'utente viene informato di un fallimento con un alert di tipo danger (vedi **Alert del login fallito** nelle [Note](#note)) |
| `logout` | `() => void` | Svuota lo storage e imposta `isAuthenticated` a `false` |
| `createAxiosInstances` | `(onUnauthorized?, onNotFound?, onGenericError?) => Promise<AxiosInstance>` | Restituisce un'istanza Axios configurata con interceptor sugli errori |
| `fetchHeartbeat` | `() => Promise<void>` | Chiama l'endpoint heartbeat e aggiorna il token |
| `getTokenExpiry` | `(token?: string) => number \| undefined` | Decodifica il JWT e restituisce i millisecondi alla scadenza meno `timeDeducted`; `undefined` per il backend token quando `autoLogin` è attivo (non scade mai) |
| `checkTokenValidity` | `(token: string) => boolean` | Restituisce `true` se il token è presente e non scaduto (un token è scaduto a partire dal secondo del suo `exp`); sempre `true` per il backend token quando `autoLogin` è attivo |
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
- Dopo un auto-login riuscito, il `backendToken` viene salvato in `localStorage` sotto `accessToken`, la stessa chiave che un login con credenziali usa per il token di sessione: l'istanza Axios lo invia come `Authorization: Bearer …` a ogni richiesta. Non è un JWT e non ha scadenza, quindi `getTokenExpiry` e `checkTokenValidity` non disconnettono mai l'utente a causa sua.
- Con auto-login attivo, solo la sessione aperta con il `backendToken` salta i timer di sessione (nessuna scadenza, nessun heartbeat). Una sessione con token di sessione, ad es. da un `login()` con credenziali, li mantiene come senza auto-login: una sessione con scadenza termina con l'alert di tipo danger "Sessione scaduta" quando il token di sessione scade, e con `infiniteSession: true` l'heartbeat la rinnova. Quando termina, l'auto-login viene eseguito di nuovo, a meno che un auto-login precedente sia fallito (`autoLoginError` è valorizzato) e non sia stato ritentato.
- Al ricaricamento della pagina con auto-login attivo, se `localStorage` contiene ancora il `backendToken` configurato e l'utente, la sessione viene ripristinata: nessuna nuova richiesta di auto-login e l'utente resta sulla pagina ricaricata. Se l'utente manca, o il token memorizzato differisce dal `backendToken` configurato (ad es. è stato modificato in `config.json`), l'auto-login viene eseguito di nuovo e porta l'utente alla landing page.
- Quando `infiniteSession: true`, `fetchHeartbeat` viene chiamato a intervalli prima della scadenza del token per ottenerne uno nuovo senza re-login. Se l'heartbeat fallisce, l'utente viene disconnesso. Se riesce ma la risposta non contiene l'header `token`, l'utente viene disconnesso anche in questo caso, con l'alert di tipo danger "Sessione scaduta".
- Quando `autoLoginError` è valorizzato (auto-login fallito), l'effetto di auto-login non ritenta da solo: `Login` renderizza `DefaultAutoLoginFallback` o una pagina di fallback personalizzata. `retryAutoLogin()` azzera l'errore ed esegue di nuovo l'auto-login: `Login` mostra il loader mentre è in esecuzione, poi la landing page in caso di successo, oppure il fallback con il nuovo errore in caso di fallimento.
- **Fallback con login da credenziali** (`autoLogin: true` e `autoLoginCredentialFallback: true`): quando l'auto-login fallisce, `Login` mostra il form di login più un pulsante per ritentare l'auto-login al posto del fallback. Una sessione aperta tramite il form (`isCredentialLogin` è `true`) si comporta come senza auto-login: timer di sessione e heartbeat secondo la config, un ricaricamento della pagina con un token di sessione memorizzato valido mantiene l'utente sulla pagina senza auto-login, e quando la sessione termina (logout, scadenza, 401) l'utente trova il form di login con il pulsante per ritentare e l'auto-login non viene eseguito da solo. Una sessione aperta con il `backendToken` si comporta come senza l'opzione. Con la chiave assente o `false`, non cambia nulla.
- **Più tab dello stesso browser** condividono un'unica sessione memorizzata (`localStorage`), e ogni tab segue le modifiche fatte nelle altre:
  - quando la sessione termina in un'altra tab (logout, scadenza, un `401`, o il token di sessione memorizzato diventa illeggibile), anche questa tab termina la propria sessione: `isAuthenticated` diventa `false`, le route protette riportano l'utente a `/` e non viene mostrato alcun alert. Questa tab non scrive nello storage, che l'altra tab ha già impostato. In un'installazione con auto-login, l'auto-login viene quindi eseguito di nuovo come dopo un logout nella stessa tab (non dopo una sessione di fallback con login da credenziali);
  - quando un'altra tab rinnova il token di sessione dello stesso utente (stesso `id`), questa tab lo adotta in silenzio e i suoi timer di sessione seguono il nuovo token;
  - quando un'altra tab memorizza la sessione di un utente diverso (`id` diverso), questa tab termina la propria sessione come sopra, così non mostra mai la pagina di un utente con la credenziale di un altro;
  - una tab che non ha effettuato l'accesso ignora un login fatto in un'altra tab: resta dov'è, non invia alcun heartbeat e non arma alcun timer di scadenza per quella sessione, e la adotta solo al ricaricamento.
- **Alert del login fallito**: un `login` fallito mostra un solo alert di tipo danger, su `Login`, su `SmartLogin` e quando l'app host lo chiama direttamente. Nessuna risposta dal server: la chiave opzionale `axiosErrors.networkError` della config, oppure `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.` in sua assenza; `getAxiosErrorMessage` non viene chiamata, perché non c'è uno status. Una risposta riuscita senza token di sessione: `axiosErrors.defaultMessage`, e il loader si chiude qualunque cosa dicano `stopLoaderOnFinish` e `useCustomLoginTimeout`. Uno status di errore: l'alert di errore axios descritto sotto, che `getAxiosErrorMessage` può sopprimere. L'heartbeat, l'auto-login e le istanze create da `createAxiosInstances` continuano a non mostrare alcun alert quando il server è irraggiungibile.
- `createAxiosInstances` accetta callback opzionali: `onUnauthorized` ha come default `logout`.
- **Rinnovo del token dalla risposta** (`renewTokenFromResponse: true` in `config.json`, disattivato di default): ogni risposta 2xx di un'istanza creata da `createAxiosInstances` che porta un nuovo token di sessione nell'header `Token` sostituisce il token corrente tramite lo stesso setter usato da `login()`, quindi stato di autenticazione, `localStorage` e timer della sessione in scadenza lo seguono: la sessione dura finché l'utente continua a usare l'app. Funziona con entrambi i tipi di sessione, e anche con una sessione di fallback con login da credenziali, che ha un token di sessione; con `infiniteSession: true` ogni rinnovo riarma anche l'intervallo dell'heartbeat. L'header viene ignorato quando la credenziale memorizzata non è un token di sessione valido (nessun token di sessione ancora per la risposta di `login()`, risposte che arrivano dopo un logout, un token memorizzato scaduto o non valido, il backend token di un'installazione con autologin, che non viene mai sostituito), quando contiene il token corrente e quando non è un JWT decodificabile con un `exp` futuro (nessun logout, e nulla viene scritto nella console). Un `401` esegue comunque il logout. Il backend deve esporre l'header tramite CORS (`Access-Control-Expose-Headers: Token`), altrimenti il browser lo nasconde e nulla viene rinnovato.
- **Origini fidate**: con `trustedOrigins` in `config.json` (anche `[]`), un'istanza creata da `createAxiosInstances` invia il token di sessione solo all'origine di `baseUri` e alle origini elencate, e con `renewTokenFromResponse: true` adotta un nuovo token solo dalle loro risposte; le richieste altrove partono senza il token. Senza la chiave invia il token a ogni origine e adotta un token rinnovato da qualsiasi risposta 2xx, come prima: usala solo verso backend di cui ti fidi. Da 1.0.0 una chiave assente significa `[]` (vedi [fetchAxiosConfig](../utils/fetchAxiosConfig.md)).
- **Testi degli errori axios da codice** (prop `getAxiosErrorMessage`): chiamata con lo status e l'errore axios completo ogni volta che un'istanza creata da `createAxiosInstances` mostra un alert di errore, quindi un cambio di lingua a runtime si vede nell'alert successivo, anche su un'istanza creata prima. Il valore restituito è il testo dell'alert così com'è (senza suffisso dello status); `undefined` ripiega sul testo di `config.json` (`unauthorized` per `401`, `notFound` per `404`, `defaultMessage` + status + `data.error` negli altri casi); `null` o `''` non mostra alcun alert. In ogni caso `onUnauthorized` / `onNotFound` / `onGenericError` vengono eseguiti, un `401` rimuove comunque il token e la promise viene comunque rigettata.
- **Testo dell'alert di sessione scaduta da codice** (prop `getSessionExpiredMessage`): chiamata senza argomenti ogni volta che l'alert di sessione scaduta sta per essere mostrato, cioè quando il timer della sessione in scadenza esegue il logout dell'utente (`infiniteSession: false`), quando un token di sessione memorizzato è già scaduto al ricaricamento (in entrambe le modalità di sessione) e quando l'heartbeat di una sessione infinita non restituisce alcun token di sessione, quindi un cambio di lingua a runtime si vede nell'alert successivo. Il valore restituito è il testo dell'alert così com'è; `undefined` ripiega su `Sessione scaduta`; `null` o `''` non mostra alcun alert. Il logout avviene in ogni caso. L'alert del token non valido (`Token non valido`) e gli alert di errore axios non sono interessati.
