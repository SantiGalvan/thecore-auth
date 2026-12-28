# ConfigProvider / useConfig

> 🇬🇧 [English](../../contexts/ConfigProvider.md) | 🇪🇸 [Español](../../es/contexts/ConfigProvider.md)

## Panoramica

`ConfigProvider` legge `public/config.json` (la configurazione del bundle) a runtime, vi sovrappone l'eventuale configurazione del dispositivo e rende disponibile ogni chiave del risultato nell'intera applicazione tramite `useConfig()`. Inietta inoltre funzioni di utilità per accesso a IndexedDB, formattazione delle date e generazione della chiave di sessione. Se non è leggibile né la configurazione del bundle né una configurazione del dispositivo, renderizza una `ErrorPage` con un template di configurazione.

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
    "defaultMessage": "Si è verificato un errore",
    "networkError": "Impossibile contattare il server. Verifica la connessione di rete e riprova."
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "accessibleLogin": false,
  "passwordReveal": "never",
  "backendToken": "",
  "isDebug": false,
  "stopLoaderOnFinish": true
}
```

`axiosErrors.networkError` è opzionale: è il testo dell'alert mostrato quando un login non riceve
risposta dal server. Senza di essa l'alert dice `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.`

`accessibleLogin` è opzionale, `false` per impostazione predefinita: con `true`, `Login` ha un contrasto
più marcato, controlli più grandi e, se `passwordReveal` lo richiede, un controllo per mostrare
la password ([Login accessibile](../pages/Login.md#login-accessibile)). Una configurazione del dispositivo
può impostarla per un singolo dispositivo.
Dalla 1.0.0 il login accessibile è sempre attivo e la chiave viene rimossa ([Aggiornamento alla 1.0.0](../../../DOCUMENTATION_IT.md#aggiornamento-alla-100)).

`passwordReveal` è opzionale e viene letta solo con `accessibleLogin: true`: con `"never"` (default quando la
chiave è assente) non c'è il controllo per mostrare la password, `"timed"` nasconde di nuovo la password
mostrata dopo 10 secondi, `"toggle"` la lascia visibile finché l'utente non la nasconde. Qualsiasi altro
valore conta come `"never"` e registra un warning
([Visualizzazione della password](../pages/Login.md#visualizzazione-della-password)).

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
| `deviceConfig` | `object \| null` | La configurazione del dispositivo memorizzata su questo dispositivo, così come salvata; `null` quando non ne è memorizzata alcuna. Vedi [Configurazione del dispositivo](#configurazione-del-dispositivo) |
| `saveDeviceConfig` | `(input) => Promise<void>` | Memorizza una configurazione del dispositivo e la applica subito. `input`: un oggetto, una stringa JSON o un `File`/`Blob` (es. il file scelto in `ConfigFileReaderAllBrowser`). Viene rifiutata, senza memorizzare nulla, quando `input` non è un oggetto JSON (`SyntaxError` per JSON malformato, `TypeError` per un array, `null` o un non-oggetto) |
| `clearDeviceConfig` | `() => Promise<void>` | Rimuove la configurazione del dispositivo e torna subito alla configurazione del bundle |
| `setDataWithAutoId` | `(dbName, storeName, data) => Promise<IDBValidKey>` | Scrive un record assegnando un ID numerico univoco auto-generato se `data.id` è mancante, e restituisce l'ID con cui il record è stato salvato. Un `id` pari a `0` viene mantenuto. L'`id` generato viene scritto anche nell'oggetto `data` ricevuto. |

### Configurazione del dispositivo

Tutti i dispositivi che eseguono la stessa build leggono lo stesso `/config.json` del bundle. Un'app
host che ha bisogno di valori per dispositivo (per esempio il `backendToken` o l'`appKey` propri di
un dispositivo) fa scegliere all'utente un `config.json` sul dispositivo e lo passa a
`saveDeviceConfig`. Le app host che non la chiamano mai si comportano esattamente come prima.
Contesto: [ADR 0006](../adr/0006-device-config-overlays-bundled-config.md).

- **Sovrapposizione.** La configurazione effettiva è la configurazione del bundle con sopra la
  configurazione del dispositivo, in modo superficiale: una chiave della configurazione del
  dispositivo sostituisce la stessa chiave della configurazione del bundle, oggetti annidati
  (es. `axiosErrors`) inclusi, quindi un oggetto annidato va fornito per intero. Le chiavi che la
  configurazione del dispositivo non contiene mantengono il valore del bundle.
- **I valori calcolati prevalgono.** `version`, `sessionKey`, `activity`, `deviceConfig`, le
  funzioni della configurazione del dispositivo e gli helper IndexedDB/data non possono essere
  sovrascritti da una configurazione del dispositivo né dalla configurazione del bundle: una
  configurazione che contiene una di queste chiavi la vede scartata. `isDevelopment`,
  `hasSessionKey` e `appKey` vengono letti dalla configurazione effettiva come qualsiasi altra
  chiave.
- **Persistenza.** La configurazione del dispositivo è memorizzata in IndexedDB (database
  `thecore-auth-device-config`, store `deviceConfig`) e applicata a ogni avvio, attraverso le nuove build, finché
  non viene sostituita o rimossa. Il database viene creato dal primo `saveDeviceConfig`: una app host
  che non ne salva mai una non ottiene alcun database. I salvataggi e le rimozioni vengono applicati
  nell'ordine in cui sono chiamati.
- **Avvio.** La configurazione del bundle e quella del dispositivo vengono lette in parallelo. Con
  una configurazione del dispositivo memorizzata, l'app si avvia anche quando `/config.json` manca
  (lo segnala un warning in console); `ErrorPage` compare solo quando mancano entrambe, anche dopo `clearDeviceConfig()` su un dispositivo senza
  configurazione del bundle. Se la
  configurazione del dispositivo non è leggibile, un warning in console lo segnala e si applica la
  sola configurazione del bundle. Un primo avvio senza nessuna delle due non può mostrare un
  selettore: distribuire una configurazione del bundle per configurare un dispositivo.
- **Sessione.** Salvare o rimuovere aggiorna la configurazione senza ricaricare e non tocca la
  sessione. Richiedere il file prima del login; se cambia `baseUri` o `backendToken` mentre un
  utente è autenticato, ricaricare o fare logout dopo il salvataggio. Una `sessionKey` già
  memorizzata per la scheda mantiene il suo prefisso fino alla prossima sessione del browser, anche
  se `appKey` cambia.
- **Richieste.** `AuthProvider` e ogni istanza di `createAxiosInstances` usano la configurazione
  effettiva, quindi `baseUri`, `axiosErrors` e `trustedOrigins` di una configurazione del dispositivo
  si applicano ad esse; un'istanza mantiene la configurazione con cui è stata creata
  ([ADR 0014](../adr/0014-axios-reads-the-effective-config.md),
  [fetchAxiosConfig](../utils/fetchAxiosConfig.md)).

```jsx
import { useState } from 'react';
import { ConfigFileReaderAllBrowser, useConfig } from 'thecore-auth';

function DeviceSetup() {
  const { deviceConfig, saveDeviceConfig, clearDeviceConfig } = useConfig();
  const [error, setError] = useState(null);

  const handleFileChange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      await saveDeviceConfig(file);
      setError(null);
    } catch {
      setError('Il file selezionato non è un config.json valido');
    }
  };

  if (deviceConfig) return <button onClick={clearDeviceConfig}>Usa la configurazione predefinita</button>;

  return (
    <>
      <ConfigFileReaderAllBrowser handleFileChange={handleFileChange} />
      {error && <p>{error}</p>}
    </>
  );
}
```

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

- `ConfigProvider` renderizza `ErrorPage` (non `null`) finché la configurazione non è caricata; il messaggio di errore compare solo quando non è leggibile né la configurazione del bundle né una configurazione del dispositivo. I figli non vengono mai montati con un oggetto config vuoto.
- `fetchConfig` è protetto da un flag `useRef` che garantisce l'esecuzione esattamente una volta, anche in React Strict Mode.
- In sviluppo (`isDevelopment: true` nella config), la versione è letta da `package.json` a build time. In produzione viene recuperata da `/package.json` a runtime. Se il fetch fallisce, risponde con uno stato non 2xx o restituisce un body che non è un oggetto JSON, l'app host viene comunque renderizzata: `version` è `undefined` (quindi il badge di versione del login è nascosto a meno che `customVersion` sia impostato) e un warning in console segnala che il `package.json` dell'app host non è stato letto.
- `renewTokenFromResponse` (opzionale, `false` se assente): quando è `true`, `AuthProvider` rinnova il token di sessione dall'header `Token` di ogni risposta riuscita. Vedi [AuthProvider](./AuthProvider.md).
- `hasSessionKey: true` + stringa `appKey` opzionale genera un UUID prefissato memorizzato in `sessionStorage`. La chiave persiste per tutta la durata del tab del browser.
- `showHeaderButton` è **deprecata ed esce da thecore-auth nella 1.0.0** ([ADR 0016](../adr/0016-product-components-leave-at-1-0-0.md)): la legge solo il [`Header`](../components/SpotRfidHeader.md) deprecato. Quando la chiave è nella configurazione effettiva (del bundle o del dispositivo, qualunque sia il valore), un warning in console per caricamento di pagina chiede di gestirla nella app host; con [`AppHeader`](../components/AppHeader.md), passa `showBack`. Fino ad allora la chiave resta leggibile tramite `useConfig()`.
