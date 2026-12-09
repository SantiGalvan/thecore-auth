# ConfigProvider / useConfig

> 🇬🇧 [English](../../contexts/ConfigProvider.md) | 🇪🇸 [Español](../../es/contexts/ConfigProvider.md)

## Panoramica

`ConfigProvider` legge `public/config.json` a runtime e rende disponibile ogni chiave nell'intera applicazione tramite `useConfig()`. Inietta inoltre funzioni di utilità per accesso a IndexedDB, formattazione delle date e generazione della chiave di sessione. Se il file non può essere recuperato, renderizza una `ErrorPage` con un template di configurazione.

---

## Setup

Inserire `ConfigProvider` alla radice dell'albero, avvolgendo tutti gli altri provider.

```jsx
import { ConfigProvider } from 'thecore-auth';

function App() {
  return (
    <ConfigProvider>
      {/* tutti gli altri provider e la tua app */}
    </ConfigProvider>
  );
}
```

`public/config.json` deve esistere. Esempio minimo:

```json
{
  "baseUri": "https://api.example.com",
  "authenticatedEndpoint": "/auth/login",
  "usersEndpoint": "/users",
  "heartbeatEndpoint": "/auth/heartbeat",
  "firstPrivatePath": "/dashboard/",
  "firstPrivateTitle": "Dashboard",
  "infiniteSession": true,
  "timeDeducted": 30000,
  "renewTokenFromResponse": false,
  "alertTimeout": 5000,
  "axiosTimeout": 10000,
  "axiosErrors": {
    "unauthorized": "Sessione scaduta",
    "notFound": "Risorsa non trovata",
    "defaultMessage": "Si è verificato un errore"
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "backendToken": "",
  "isDebug": false,
  "showHeaderButton": true,
  "stopLoaderOnFinish": true
}
```

---

## API dell'hook

```js
const config = useConfig();
```

Tutte le chiavi di `config.json` sono disponibili direttamente. In aggiunta, `ConfigProvider` inietta:

| Valore | Tipo | Descrizione |
|---|---|---|
| `version` | `string \| undefined` | Versione del pacchetto letta da `package.json` (o `/package.json` in produzione); `undefined` quando il `/package.json` dell'app host non è leggibile |
| `sessionKey` | `string \| null` | Chiave di sessione univoca memorizzata in `sessionStorage`; `null` se `hasSessionKey` è falsy |
| `activity` | `object` | Segnali di attività utente dall'hook interno `useUserActivity` |
| `setCurrentDate` | `() => string` | Restituisce data/ora corrente nel formato `"dd/mm/yyyy hh:mm:ss"` |
| `openIndexedDB` | `(dbName, storeName) => Promise<IDBDatabase>` | Apre (o crea) un database IndexedDB |
| `getDataIndexedDB` | `(dbName, storeName, key) => Promise<any>` | Legge un record per chiave da uno store IndexedDB |
| `setDataIndexedDB` | `(dbName, storeName, data) => Promise<IDBValidKey>` | Scrive un record in uno store IndexedDB (richiede `data.id`) |
| `generateUniqueId` | `(dbName, storeName) => Promise<number>` | Restituisce un ID numerico univoco non ancora presente nello store |
| `setDataWithAutoId` | `(dbName, storeName, data) => Promise<IDBValidKey>` | Scrive un record assegnando un ID numerico univoco auto-generato se `data.id` è mancante, e restituisce l'ID con cui il record è stato salvato. Un `id` pari a `0` viene mantenuto. L'`id` generato viene scritto anche nell'oggetto `data` ricevuto. |

### Store IndexedDB

Ogni helper che accetta uno `storeName` crea quello store (key path `id`) al primo utilizzo, anche
quando il database esiste già con altri store. IndexedDB aggiunge uno store solo tramite un upgrade
di versione, quindi gli helper aprono il database alla sua versione corrente e, quando lo store
manca, incrementano la versione di uno.

- `getDataIndexedDB` e `setDataIndexedDB` chiudono la propria connessione al termine della
  transazione.
- La connessione restituita da `openIndexedDB` resta aperta finché non si chiama `db.close()`. Si
  chiude da sola quando una chiamata successiva aggiunge uno store allo stesso database, quindi non
  va conservata tra chiamate di questo tipo.
- Se un'altra connessione al database non si chiude su `versionchange` (per esempio una aperta da
  `useIndexedDB` sullo stesso database, o da un'altra scheda), l'aggiunta di uno store viene
  rifiutata con una `DOMException` di nome `BlockedError` invece di restare in attesa.

---

## Utilizzo

```jsx
import { useConfig } from 'thecore-auth';

function ApiExample() {
  const {
    baseUri,
    heartbeatEndpoint,
    isDebug,
    setCurrentDate,
    getDataIndexedDB,
    setDataWithAutoId,
  } = useConfig();

  const saveRecord = async () => {
    await setDataWithAutoId('myApp', 'logs', { message: 'Azione eseguita' });
    if (isDebug) console.log('[App]: record salvato alle', setCurrentDate());
  };

  return (
    <div>
      <p>API base: {baseUri}</p>
      <p>Heartbeat: {heartbeatEndpoint}</p>
      <button onClick={saveRecord}>Salva log</button>
    </div>
  );
}
```

---

## Note

- `ConfigProvider` renderizza `ErrorPage` (non `null`) finché la configurazione non è caricata. I figli non vengono mai montati con un oggetto config vuoto.
- `fetchConfig` è protetto da un flag `useRef` che garantisce l'esecuzione esattamente una volta, anche in React Strict Mode.
- In sviluppo (`isDevelopment: true` nella config), la versione è letta da `package.json` a build time. In produzione viene recuperata da `/package.json` a runtime. Se il fetch fallisce, risponde con uno stato non 2xx o restituisce un body che non è un oggetto JSON, l'app host viene comunque renderizzata: `version` è `undefined` (quindi il badge di versione del login è nascosto a meno che `customVersion` sia impostato) e un warning in console segnala che il `package.json` dell'app host non è stato letto.
- `renewTokenFromResponse` (opzionale, `false` se assente): quando è `true`, `AuthProvider` rinnova il token di sessione dall'header `Token` di ogni risposta riuscita. Vedi [AuthProvider](./AuthProvider.md).
- `hasSessionKey: true` + stringa `appKey` opzionale genera un UUID prefissato memorizzato in `sessionStorage`. La chiave persiste per tutta la durata del tab del browser.
