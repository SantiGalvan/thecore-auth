# thecore-auth — Documentazione (Italiano)

> 🇬🇧 [Documentation in English](https://github.com/SantiGalvan/thecore-auth/blob/main/README.md) | 🇪🇸 [Documentación en Español](https://github.com/SantiGalvan/thecore-auth/blob/main/DOCUMENTATION_ES.md)

> Versione: 0.0.242 | Licenza: MIT | Autore: Santiago Galvan

---

## Cos'è thecore-auth?

**thecore-auth** è una libreria React che fornisce un sistema di autenticazione completo basato su **JWT (JSON Web Tokens)**, integrato con **React Router** e costruito seguendo il pattern architetturale **thecore**.

Include già pronti all'uso:
- Login / logout con JWT e refresh automatico del token
- Context provider per autenticazione, loading, alert, modal, form e routing
- Componenti UI (form di login, modal, input, loader, alert)
- Hook di utilità per rilevamento del dispositivo, gestione form, IndexedDB e altro
- Re-export dell'intera API di React Router, così l'app e il pacchetto condividono un'unica copia del router

---

## Metriche di qualità

<!-- Generata da `npm run readme-metrics` a ogni version bump: non modificare tra i marcatori. -->
<!-- quality-metrics:start -->
Misurate sulla versione 0.0.242.

| Metrica | Risultato |
|---|---|
| Coverage degli statement | 100% (1892/1892) |
| Coverage dei branch | 100% (1132/1132) |
| Coverage delle funzioni | 100% (477/477) |
| Coverage delle righe | 100% (1660/1660) |
| Test | 1904 passati, 0 falliti, 0 saltati |
| JavaScript iniziale | 179,3 kB minificato, prima di gzip (più 138,9 kB caricati on demand) |
| CSS | 73,0 kB minificato, prima di gzip |
| Provenance | Pubblicato con la [provenance npm](https://docs.npmjs.com/viewing-package-provenance) |
<!-- quality-metrics:end -->

- La **coverage** è misurata su `src/`, esclusi solo pochi errori di IndexedDB che richiedono un browser
  reale. Ogni pull request e ogni release devono restare al 100%, altrimenti il controllo fallisce.
- I **test** comprendono quelli degli script del repository. Il report dei test e il riepilogo della coverage
  di ogni versione sono allegati alla sua GitHub Release: vedi [Release evidence](#release-evidence).
- Il **JavaScript iniziale** è il setup consigliato con le sue dipendenze, senza React, React DOM e React
  Router. Per misurarlo, lancia `npm run size-check` in questo repository.
- La **provenance** collega il pacchetto al commit e al workflow che lo hanno costruito. Per verificarla nella
  tua app, lancia `npm audit signatures`.

---

## Installazione

### 1. Crea un nuovo progetto React con Vite

```bash
npm create vite@latest my-app -- --template react
cd my-app
npm install
```

### 2. Installa thecore-auth

```bash
npm install thecore-auth
```

### 3. Importa il CSS

Nel tuo file CSS principale (es. `src/index.css`) aggiungi:

```css
@import url('../node_modules/thecore-auth/dist/thecore-auth.css');
```

Oppure direttamente in `src/main.jsx`:

```jsx
import 'thecore-auth/dist/thecore-auth.css';
```

---

## Configurazione richiesta

Crea il file `public/config.json` nel tuo progetto. Questo file viene caricato a runtime e pilota l'intero sistema di autenticazione:

```json
{
  "baseUri": "https://api.mia-app.it",
  "authenticatedEndpoint": "/auth/login",
  "usersEndpoint": "/auth/me",
  "heartbeatEndpoint": "/auth/refresh",
  "firstPrivatePath": "/dashboard",
  "firstPrivateTitle": "Dashboard",
  "defaultTitle": "La mia App",
  "infiniteSession": false,
  "timeDeducted": 60000,
  "renewTokenFromResponse": false,
  "alertTimeout": 4000,
  "axiosErrors": {
    "unauthorized": "Sessione scaduta. Effettua nuovamente il login.",
    "notFound": "Risorsa non trovata.",
    "defaultMessage": "Si è verificato un errore imprevisto.",
    "networkError": "Impossibile contattare il server. Verifica la connessione di rete e riprova."
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "accessibleLogin": false,
  "passwordReveal": "never",
  "backendToken": "",
  "isDebug": false,
  "environmentInfoLog": false,
  "isDevelopment": false,
  "hasSessionKey": false,
  "appKey": "mia-app",
  "useCustomLoginTimeout": false,
  "customLoginTimeout": 10000,
  "stopLoaderOnFinish": true,
  "timerInfiniteSession": "",
  "customDeviceType": "",
  "sileoToastEnabled": false,
  "sileoToastConfig": {
    "position": "bottom-center",
    "options": {
      "fill": "#000000",
      "duration": 2000,
      "styles": {
        "title": "text-white font-semibold",
        "description": "text-white/75",
        "badge": "bg-white/20"
      }
    }
  },
  "pwa": {
    "enabled": false,
    "promptOnLoad": false,
    "customPrompt": false
  },
  "routes": [
    { "path": "/dashboard", "title": "Dashboard" },
    { "path": "/profilo", "title": "Profilo" }
  ],
  "configRoutes": []
}
```

| Chiave | Tipo | Descrizione |
|--------|------|-------------|
| `baseUri` | `string` | URL base dell'API backend |
| `authenticatedEndpoint` | `string` | Percorso dell'endpoint di login |
| `usersEndpoint` | `string` | Endpoint per ottenere l'utente autenticato |
| `heartbeatEndpoint` | `string` | Endpoint per aggiornare il token JWT |
| `firstPrivatePath` | `string` | Percorso di redirect dopo il login |
| `firstPrivateTitle` | `string` | Titolo della prima pagina privata |
| `infiniteSession` | `boolean` | Se `true`, la sessione non scade mai |
| `timeDeducted` | `number` | Millisecondi da sottrarre alla scadenza del token per il refresh anticipato |
| `trustedOrigins` | `string[]` | Origini, oltre a quella di `baseUri`, che ricevono il token di sessione e possono rinnovarlo. Quando presente (anche `[]`), le richieste verso qualsiasi altra origine partono senza il token e il loro header `Token` viene ignorato. Se assente: nessuna restrizione, come prima; **da 1.0.0 assente significa `[]`**. Le voci non valide vengono ignorate con un warning |
| `renewTokenFromResponse` | `boolean` | Se `true`, ogni risposta riuscita (2xx) che porta un nuovo token di sessione nell'header `Token` sostituisce quello corrente, così la sessione dura finché l'utente continua a usare l'app. Se assente o `false` è disabilitato. Non sostituisce mai il backend token; una sessione di fallback con login da credenziali viene rinnovata |
| `alertTimeout` | `number` | Durata (ms) della visualizzazione degli alert |
| `axiosErrors` | `object` | Messaggi di errore personalizzati per 401 (`unauthorized`), 404 (`notFound`) ed errori generici (`defaultMessage`, mostrato anche quando la risposta di un login non apre una sessione). `networkError`, opzionale: l'alert di un login che non riceve risposta dal server; senza di essa il testo è `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.` |
| `clearLoginFormOnError` | `boolean` | Svuota entrambi i campi del form di login (email e password) dopo un login fallito. Un login riuscito svuota sempre la password |
| `autoLogin` | `boolean` | Abilita il login automatico machine-to-machine |
| `autoLoginCredentialFallback` | `boolean` | Con `autoLogin` attivo, un auto-login fallito mostra il form di login più un pulsante per ritentare l'auto-login al posto del fallback dell'auto-login (default `false`, ignorato quando `autoLogin` è disattivato) |
| `accessibleLogin` | `boolean` | Attiva il login accessibile: `Login` con contrasto più marcato, controlli più grandi, un overlay più scuro dietro lo spinner e, se `passwordReveal` lo richiede, un controllo per mostrare la password (default `false`). Dalla 1.0.0 è sempre attivo e la chiave viene rimossa ([Aggiornamento alla 1.0.0](#aggiornamento-alla-100)). Una configurazione del dispositivo può impostarla per un singolo dispositivo. Le variabili CSS che imposti tu prevalgono comunque ([dettagli](docs/it/pages/Login.md#login-accessibile)) |
| `passwordReveal` | `string` | Come il login accessibile mostra la password digitata; letta solo con `accessibleLogin: true`. `"never"` (default quando la chiave è assente): nessun controllo per mostrare la password, consigliato sui terminali condivisi. `"timed"`: la password torna nascosta dopo 10 secondi. `"toggle"`: resta visibile finché l'utente non la nasconde. Qualsiasi altro valore conta come `"never"` e registra un warning ([dettagli](docs/it/pages/Login.md#visualizzazione-della-password)) |
| `backendToken` | `string` | Token usato per l'auto-login. **⚠️ Pubblico e senza scadenza:** chiunque riesca a caricare l'app può leggerlo da `config.json`. Lascialo vuoto a meno che tu non usi `autoLogin`, limita sul backend ciò che autorizza e ruotalo ([threat model](docs/it/security/threat-model.md#2-backend-token-pubblico-e-senza-scadenza)) |
| `isDebug` | `boolean` | Abilita il logging di debug in console |
| `sileoToastEnabled` | `boolean` | Abilita le notifiche toast Sileo per mobile |
| `sileoToastConfig` | `object` | Opzioni Sileo: `position`, `options.fill`, `options.duration`, `options.styles` |
| `hasSessionKey` | `boolean` | Genera una chiave di sessione univoca per ogni tab del browser |
| `appKey` | `string` | Prefisso dell'app per la chiave di sessione |
| `isDevelopment` | `boolean` | Flag per la modalità di sviluppo |
| `defaultTitle` | `string` | Titolo predefinito del browser tab |
| `routes` | `array` | Array di `{ path, title }` per l'aggiornamento automatico del titolo |
| `configRoutes` | `array` | Rotte aggiuntive iniettate dal pacchetto |
| `tokenLog` | `boolean` | **Deprecata, rimossa nella 1.0.0.** Nessun effetto: il token di sessione e il backend token non vengono mai scritti nella console. Con `true`, un warning in console per caricamento di pagina chiede di rimuovere la chiave |
| `environmentInfoLog` | `boolean` | Logga in console ogni lettura di `useEnvironmentInfo` (debug); assente o `false` disabilita il logging |
| `showHeaderButton` | `boolean` | **Deprecata, rimossa nella 1.0.0.** Mostra il pulsante indietro del `Header` deprecato lontano da `home/:id`. Quando la chiave è nella configurazione effettiva, un warning in console per caricamento di pagina chiede di gestirla nella tua app host (con `AppHeader`, passa `showBack`) |
| `useCustomLoginTimeout` | `boolean` | Abilita un timeout personalizzato per la richiesta di login |
| `customLoginTimeout` | `number` | Timeout (ms) per il login quando `useCustomLoginTimeout` è `true` |
| `stopLoaderOnFinish` | `boolean` | Nasconde il loader globale al termine di un login, a meno che `useCustomLoginTimeout` sia `true`. Un login fallito lo nasconde sempre |
| `timerInfiniteSession` | `string` | Stringa cron per la pianificazione dell'heartbeat in sessione infinita |
| `customDeviceType` | `string` | Sovrascrive il tipo di dispositivo rilevato (`'mobile'`, `'tablet'`, `'desktop'`) |
| `pwa` | `object` | Config prompt installazione PWA: `enabled`, `promptOnLoad`, `customPrompt` |

---

## Avvio rapido — Setup completo

### `src/main.jsx`

```jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  ConfigProvider,
  LoadingProvider,
  AlertProvider,
  AuthProvider,
  LoginFormProvider,
  ModalProvider
} from 'thecore-auth';
import App from './App.jsx';
import 'thecore-auth/dist/thecore-auth.css';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ConfigProvider>
        <LoadingProvider>
          <AlertProvider>
            <AuthProvider>
              <LoginFormProvider>
                <ModalProvider>
                  <App />
                </ModalProvider>
              </LoginFormProvider>
            </AuthProvider>
          </AlertProvider>
        </LoadingProvider>
      </ConfigProvider>
    </BrowserRouter>
  </StrictMode>
);
```

### `src/App.jsx`

```jsx
import { PackageRoutes, RouteProvider } from 'thecore-auth';

// Le tue pagine private
import Dashboard from './pages/Dashboard';

// Definisci le rotte private
const privateRoutes = [
  { path: '/dashboard', element: <Dashboard /> }
];

export default function App() {
  return (
    <RouteProvider privateRoutes={privateRoutes} publicRoutes={[]}>
      <PackageRoutes
        firstPrivateElement={<Dashboard />}
      />
    </RouteProvider>
  );
}
```

---

## Context Provider e Hook

### ConfigProvider / useConfig

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/contexts/ConfigProvider.md)

Carica ed espone la configurazione runtime da `config.json`. Fornisce anche utility per IndexedDB e la data corrente.

```jsx
import { useConfig } from 'thecore-auth';

function MioComponente() {
  const { config, version, setCurrentDate } = useConfig();

  return <p>API base: {config.baseUri}</p>;
}
```

**Valori restituiti:**

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `config` | `object` | Tutti i valori di `config.json` |
| `version` | `string` | Versione del pacchetto |
| `setCurrentDate()` | `function` | Restituisce la data corrente come `dd/mm/yyyy hh:mm:ss` |
| `openIndexedDB(db, store)` | `function` | Apre una connessione IndexedDB |
| `getDataIndexedDB(db, store, key)` | `function` | Legge un valore da IndexedDB |
| `setDataIndexedDB(db, store, data)` | `function` | Scrive un valore su IndexedDB |
| `generateUniqueId(db, store)` | `function` | Genera un ID numerico univoco |
| `setDataWithAutoId(db, store, data)` | `function` | Salva dati con ID auto-generato |
| `activity` | `object` | Stato di attività dell'utente (visibilità, focus) |
| `sessionKey` | `string \| undefined` | Chiave di sessione univoca (se `hasSessionKey: true`) |
| `deviceConfig` | `object \| null` | La configurazione del dispositivo memorizzata su questo dispositivo, oppure `null` |
| `saveDeviceConfig(input)` | `function` | Memorizza una configurazione del dispositivo (oggetto, stringa JSON o `File` selezionato) e la applica subito |
| `clearDeviceConfig()` | `function` | Rimuove la configurazione del dispositivo e torna al `config.json` del bundle |

**Configurazione del dispositivo (opzionale).** Un'app host può far usare a ogni dispositivo il proprio `config.json`: basta passare a `saveDeviceConfig` il file scelto dall'utente (per esempio da `ConfigFileReaderAllBrowser`). Le sue chiavi sovrascrivono le stesse chiavi del `/config.json` del bundle; le altre mantengono il valore del bundle. Viene memorizzata in IndexedDB e riapplicata a ogni avvio; con una configurazione del dispositivo memorizzata, l'app si avvia anche quando `/config.json` manca. Richiedere il file prima del login: il salvataggio non tocca la sessione corrente. Vedi il [riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/contexts/ConfigProvider.md#configurazione-del-dispositivo).

---

### AuthProvider / useAuth

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/contexts/AuthProvider.md)

Gestisce lo stato dell'autenticazione JWT, il refresh del token e le operazioni di login/logout.

```jsx
import { useAuth } from 'thecore-auth';

function Header() {
  const { isAuthenticated, logout } = useAuth();

  return isAuthenticated
    ? <button onClick={logout}>Esci</button>
    : <p>Non autenticato</p>;
}
```

**Valori restituiti:**

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `isAuthenticated` | `boolean \| null` | Stato autenticazione (`null` = in caricamento) |
| `autoLoginError` | `Error \| null` | Valorizzato quando l'auto-login fallisce |
| `retryAutoLogin()` | `function` | Esegue di nuovo l'auto-login senza ricaricare la pagina, dopo un fallimento |
| `isCredentialLogin` | `boolean` | Con `autoLoginCredentialFallback`, `true` dopo un login tramite il form, fino al successivo tentativo di auto-login |
| `login(e?, formData)` | `function` | Invia le credenziali di login |
| `logout()` | `function` | Cancella la sessione e reindirizza al login |
| `createAxiosInstances(...)` | `function` | Crea un'istanza axios con token Bearer |
| `fetchHeartbeat()` | `function` | Aggiorna manualmente il token JWT |
| `getTokenExpiry(token?)` | `function` | Ottiene i ms rimanenti prima della scadenza del token |
| `checkTokenValidity(token)` | `function` | Restituisce `true` se il token è ancora valido |
| `timeoutToken` | `number` | Ms al prossimo refresh del token |
| `sessionTimeout` | `number` | Ms alla scadenza della sessione |

**Rinnovo del token dalla risposta** (`renewTokenFromResponse: true`): ogni risposta 2xx di un'istanza creata da `createAxiosInstances` che porta un nuovo token di sessione nell'header `Token` sostituisce il token corrente, e il logout della sessione in scadenza si sposta alla scadenza del nuovo token. Le risposte vengono ignorate quando la credenziale memorizzata non è un token di sessione valido (nessuno ancora, scaduto o non valido, oppure il backend token di un'installazione con autologin, che non viene mai sostituito; una sessione di fallback con login da credenziali viene rinnovata), e quando l'header contiene il token corrente o non è un JWT con un `exp` futuro. Il backend deve esporre l'header tramite CORS (`Access-Control-Expose-Headers: Token`), altrimenti il browser lo nasconde e nulla viene rinnovato. Le istanze create direttamente con `fetchAxiosConfig` rinnovano solo se passi `{ config: useConfig(), onTokenRenewed }` come quinto argomento ([riferimento](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/utils/fetchAxiosConfig.md)).

**Origini fidate** (`trustedOrigins` in `config.json`): aggiungi la chiave per limitare dove un'istanza creata da `createAxiosInstances` invia il token di sessione. Le origini fidate sono l'origine di `baseUri` più le origini che elenchi; le origini vengono confrontate per schema, host e porta, e gli URL relativi contano come l'origine di `baseUri`. Una richiesta verso qualsiasi altra origine parte senza `Authorization` (non viene bloccata), e con `renewTokenFromResponse: true` un nuovo token viene adottato solo da una risposta di un'origine fidata. `"trustedOrigins": []` si fida solo di `baseUri`; elenca un secondo backend che chiami con la stessa istanza, ad esempio `"trustedOrigins": ["https://reports.example.com"]`. Una voce che non è un'origine valida viene ignorata con un warning in console. Senza la chiave l'istanza si comporta come prima: invia il token a ogni origine e adotta un token rinnovato da qualsiasi risposta 2xx, quindi usala solo verso backend di cui ti fidi e un semplice `axios.create()` (dal re-export di `axios`) per gli URL di terze parti. **Da 1.0.0 un `trustedOrigins` assente significa `[]`**: aggiungi la chiave ora, elencando ogni altro backend che chiami con l'istanza. Le istanze create direttamente con `fetchAxiosConfig` seguono la stessa regola.

**Testi degli errori axios da codice** (prop `getAxiosErrorMessage`): passa una funzione ad `AuthProvider` per decidere il testo di ogni alert di errore axios, ad esempio dal tuo livello di i18n. Riceve lo status e l'errore axios completo (i codici di errore nel body sono raggiungibili) e viene eseguita al momento dell'alert, quindi un cambio di lingua si vede nell'alert successivo. Vale anche per le richieste del pacchetto stesso (login, heartbeat, autologin).

```jsx
<AuthProvider
  getAxiosErrorMessage={(status, error) => {
    if (status === 401) return t('errors.sessionExpired');
    if (error.response?.data?.code) return t(`errors.${error.response.data.code}`);
    return undefined;
  }}
>
```

| Valore restituito | Alert |
|---|---|
| Stringa non vuota | Mostrata così com'è, senza il suffisso dello status |
| `undefined` | Il testo di `config.json` (`axiosErrors.unauthorized` / `notFound` / `defaultMessage`) |
| `null` o `''` | Nessun alert; `onUnauthorized` / `onNotFound` / `onGenericError` vengono comunque eseguiti |

La funzione non viene chiamata per un login che non riceve risposta, perché non c'è uno status: quell'alert mostra `axiosErrors.networkError`.

Senza la prop, gli alert non cambiano. Le istanze create direttamente con `fetchAxiosConfig` accettano la stessa funzione come `{ config: useConfig(), getErrorMessage }` nel quinto argomento.

**Configurazione del dispositivo e richieste**: ogni istanza creata da `createAxiosInstances`, e le richieste di `AuthProvider` stesso (login, heartbeat), usano la configurazione effettiva, quindi una configurazione del dispositivo che imposta `baseUri`, `axiosErrors` o `trustedOrigins` si applica ad esse, e una configurazione del dispositivo da sola basta per fare login. Le istanze create direttamente con `fetchAxiosConfig` leggono solo il `/config.json` del bundle, a meno che tu non passi `{ config: useConfig() }` nel quinto argomento; **da 1.0.0 quella config è obbligatoria** ([riferimento](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/utils/fetchAxiosConfig.md)).

**Testo dell'alert di sessione scaduta da codice** (prop `getSessionExpiredMessage`): passa una funzione ad `AuthProvider` per decidere il testo dell'alert di sessione scaduta, ad esempio per farlo coincidere con il testo del 401. Copre ogni sessione che termina perché scaduta: una sessione in scadenza il cui token di sessione si esaurisce (`infiniteSession: false`), un token di sessione memorizzato già scaduto al ricaricamento della pagina (in entrambe le modalità di sessione) e un heartbeat che rinnova una sessione infinita senza restituire un token di sessione. Non riceve argomenti e viene eseguita al momento dell'alert, quindi un cambio di lingua si vede nell'alert successivo.

```jsx
<AuthProvider getSessionExpiredMessage={() => t('errors.sessionExpired')}>
```

| Valore restituito | Alert |
|---|---|
| Stringa non vuota | Mostrata così com'è |
| `undefined` | Il testo predefinito, `Sessione scaduta` |
| `null` o `''` | Nessun alert; il logout avviene comunque |

Senza la prop, l'alert non cambia. L'alert del token non valido (`Token non valido`) non è interessato.

---

### LoadingProvider / useLoading

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/contexts/LoadingProvider.md)

Schermata di caricamento globale sull'intera applicazione: con `PackageRoutes` il [logo della pagina di login](#loading--loadingcomponent--loader--logoloader), con le tue rotte uno spinner.

```jsx
import { useLoading } from 'thecore-auth';

function BottoneSalva() {
  const { setIsLoading } = useLoading();

  const handleSave = async () => {
    setIsLoading(true);
    await salvaData();
    setIsLoading(false);
  };

  return <button onClick={handleSave}>Salva</button>;
}
```

**Valori restituiti:**

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `isLoading` | `boolean` | Stato corrente del caricamento |
| `setIsLoading(bool)` | `function` | Mostra o nasconde la schermata di caricamento |
| `showLoadingFor(ms?, props?)` | `function` | Mostra la schermata di caricamento per una durata fissa |
| `loadingProps` | `object` | Props dello spinner, impostate anche dal secondo argomento di `showLoadingFor`; il loader predefinito di `PackageRoutes` le ignora |

---

### AlertProvider / useAlert

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/contexts/AlertProvider.md)

Mostra notifiche in-app di tipo `danger`, `info`, `success` o `warning`.

```jsx
import { useAlert } from 'thecore-auth';

function FormInvio() {
  const { activeAlert } = useAlert();

  const handleSubmit = async () => {
    try {
      await inviaData();
      activeAlert('success', 'Dati salvati con successo!');
    } catch {
      activeAlert('danger', 'Qualcosa è andato storto.');
    }
  };

  return <button onClick={handleSubmit}>Invia</button>;
}
```

**Valori restituiti:**

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `showAlert` | `boolean` | Indica se l'alert è visibile |
| `typeAlert` | `string` | Tipo di alert (`danger`, `info`, `success`, `warning`) |
| `messageAlert` | `string` | Testo del messaggio |
| `activeAlert(type, message)` | `function` | Mostra un alert |
| `closeAlert()` | `function` | Chiude l'alert corrente |

L'alert è disegnato da `DefaultLayout`, che `PackageRoutes` monta per te. Se la tua app dichiara le proprie rotte, vedi [Usare le proprie rotte](#usare-le-proprie-rotte).

---

### ModalProvider / useModal

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/contexts/ModalProvider.md)

Sistema modal centralizzato con supporto ai tipi `submit`, `delete` e `custom`.

```jsx
import { useModal } from 'thecore-auth';

function ListaUtenti() {
  const { openModal, closeModal } = useModal();

  const handleElimina = (utente) => {
    openModal({
      type: 'delete',
      title: 'Elimina utente',
      item: utente,
      onConfirm: async () => {
        await eliminaUtente(utente.id);
        closeModal();
      }
    });
  };

  return <button onClick={() => handleElimina(utente)}>Elimina</button>;
}
```

**Opzioni di `openModal`:**

| Proprietà | Tipo | Descrizione |
|-----------|------|-------------|
| `type` | `'submit' \| 'delete' \| 'custom'` | Tipo di comportamento del modal |
| `title` | `string` | Titolo dell'intestazione |
| `component` | `ReactNode` | Contenuto da renderizzare nel modal |
| `modalData` | `object` | Dati iniziali del form |
| `onConfirm` | `function` | Callback alla conferma |
| `onCancel` | `function` | Callback all'annullamento |
| `formId` | `string` | ID del form dentro il modal |
| `item` | `any` | Entità su cui agisce il modal |
| `style` | `object` | Stili personalizzati |

---

### LoginFormProvider / useLoginForm

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/contexts/LoginFormProvider.md)

Gestisce lo stato e la personalizzazione del form di login.

```jsx
import { LoginFormProvider } from 'thecore-auth';

<LoginFormProvider
  title="Accedi al tuo account"
  label="Indirizzo email"
  buttonText="Entra"
>
  {/* children */}
</LoginFormProvider>
```

**Props del provider** (tutte facoltative; ognuna imposta solo il valore iniziale, per cambiarlo in seguito usa i setter di `useLoginForm`):

| Prop | Tipo | Default | Descrizione |
|------|------|---------|-------------|
| `title` | `string` | `'Accedi'` | Titolo della card del form |
| `label` | `string` | `'Email'` | Etichetta del campo email |
| `type` | `string` | `'email'` | Tipo di input del campo email |
| `placeholder` | `string` | `'example@example.it'` | Placeholder del campo email |
| `buttonText` | `string` | `'Accedi'` | Testo del pulsante di invio |
| `styleCardForm` | `string` | — | Classi aggiunte alla card |
| `styleContainerLogo` | `string` | — | Classi aggiunte al contenitore del logo |
| `styleLogo` | `string` | — | Classi aggiunte al logo |
| `overrideStyle` | `object` | `{}` | Stringhe di classi per slot che sostituiscono quelle predefinite |
| `customVersion` | `string` | `null` | Versione mostrata al posto di quella dell'app |

Il logo si passa alla prop `Logo` della pagina. `Login` va montato dentro `LoginFormProvider`.

---

### RouteProvider / useRoutesInjection

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/contexts/RouteProvider.md)

Registra le rotte pubbliche e private da renderizzare tramite `PackageRoutes`.

```jsx
import { RouteProvider } from 'thecore-auth';

const privateRoutes = [
  { path: '/profilo', element: <PaginaProfilo /> },
  { path: '/impostazioni', element: <PaginaImpostazioni /> }
];

const publicRoutes = [
  { path: '/chi-siamo', element: <ChiSiamo /> }
];

<RouteProvider privateRoutes={privateRoutes} publicRoutes={publicRoutes}>
  <PackageRoutes firstPrivateElement={<Dashboard />} />
</RouteProvider>
```

---

## Componenti

### PackageRoutes

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/routing/PackageRoutes.md)

Il componente di routing principale. Renderizza le rotte pubbliche, la pagina di login e protegge le rotte private con i guard di autenticazione.

```jsx
<PackageRoutes
  firstPrivateElement={<Dashboard />}
  globalLayout={MioLayout}
  headerComponent={MioHeader}
  footerComponent={MioFooter}
  showHeaderOnLogin={false}
  showFooterOnLogin={false}
  headerExcludedRoutes={['/impostazioni']}
  footerExcludedRoutes={[]}
/>
```

| Prop | Tipo | Descrizione |
|------|------|-------------|
| `firstPrivateElement` | `ReactNode` | Componente della prima rotta privata |
| `loginProps` | `object` | Props per la pagina di login: le sue [opzioni grafiche](#login) e `AutoLoginFallback` |
| `loaderProps` | `object` | Colori e testo della [schermata di caricamento](#loading--loadingcomponent--loader--logoloader), che mostra `logoImg`: `gradients`, `spinnerColor`, `text` |
| `globalLayout` | `ReactNode` | Layout wrapper personalizzato |
| `headerComponent` | `ReactNode` | Componente header |
| `footerComponent` | `ReactNode` | Componente footer |
| `showHeaderOnLogin` | `boolean` | Mostra l'header nella pagina di login |
| `showFooterOnLogin` | `boolean` | Mostra il footer nella pagina di login |
| `headerExcludedRoutes` | `string[]` | Percorsi dove l'header è nascosto |
| `footerExcludedRoutes` | `string[]` | Percorsi dove il footer è nascosto |
| `privateProvider` | `ReactNode` | Provider aggiuntivo per le rotte private |
| `customProvider` | `ReactNode` | Provider aggiuntivo per tutte le rotte |
| `promptComponent` | `ReactNode` | Componente prompt di navigazione |

---

### Login

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/pages/Login.md)

Pagina di login pre-costruita. Usata automaticamente da `PackageRoutes` al percorso `/`.

Delle props opzionali ne cambiano l'aspetto; senza di esse la pagina resta com'è. Passale a `Login`, oppure a `PackageRoutes` tramite `loginProps`:

```jsx
<PackageRoutes
  logoImg={MyLogo}
  loginProps={{ backgroundSrc: '/images/warehouse.jpg', cardVariant: 'glass', cardPosition: 'right' }}
/>
```

| Prop | Tipo | Default | Descrizione |
|------|------|---------|-------------|
| `backgroundSrc` | `string` | la variabile CSS `--bg-image` | URL dell'immagine di sfondo |
| `backgroundOpacity` | `number` | `0.5` | Opacità dell'intero livello di sfondo (da 0 a 1) |
| `backgroundColor` | `string` | `#f1f1f1` | Colore CSS dietro l'immagine |
| `cardVariant` | `'solid' \| 'glass'` | `'solid'` | Aspetto della card |
| `cardPosition` | `'center' \| 'left' \| 'right'` | `'center'` | Posizione orizzontale della card |
| `logoPosition` | `'left' \| 'top'` | `'left'` | Posizione del logo, solo su schermi larghi almeno 640px |
| `showDivider` | `boolean` | `false` | Linea tra logo e form quando sono affiancati |
| `animateEntrance` | `boolean` | `false` | Anima la card all'apertura della pagina; mai con il movimento ridotto |

---

### SmartLogin

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/pages/SmartLogin.md)

**`SmartLogin` è deprecato**: usa [`Login`](#login), che ha le stesse opzioni grafiche. Renderizza `Login` con le sue vecchie props tradotte, scrive un warning in console per caricamento di pagina e viene rimosso nella 1.0.0.

---

### LoginForm

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/LoginForm.md)

Interfaccia del form di login basata su `LoginFormProvider`. Può essere usata autonomamente in un layout personalizzato.

```jsx
import { LoginForm } from 'thecore-auth';

<LoginForm />
```

---

### DefaultLayout

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/layouts/DefaultLayout.md)

Layout wrapper che renderizza `Loading`, `Alert`, `Modal` e un layer di toast opzionale insieme al contenuto della pagina. Il layer di toast viene montato una volta caricata on demand la libreria dei toast: all'avvio quando `sileoToastEnabled` è `true`, altrimenti con il primo toast mostrato tramite `useToast`.

```jsx
import { DefaultLayout } from 'thecore-auth';

<DefaultLayout
  headerComponent={<MioHeader />}
  footerComponent={<MioFooter />}
  isMain={true}
/>
```

#### Usare le proprie rotte

`PackageRoutes` avvolge ogni rotta in `DefaultLayout`, e `DefaultLayout` è l'unico componente che disegna gli alert, l'overlay di caricamento, la modal e i toast mobile. Se la tua app dichiara le proprie rotte invece di montare `PackageRoutes`, `activeAlert` aggiorna comunque lo stato dell'alert, ma non appare nulla a schermo: questo vale anche per gli alert che thecore-auth mostra da solo (401, sessione scaduta, errori axios).

**Consigliato:** usa `DefaultLayout` come layout route attorno alle tue rotte. Renderizza la pagina tramite `<Outlet />` e porta con sé tutti e quattro i pezzi:

```jsx
import { Routes, Route, DefaultLayout } from 'thecore-auth';

<Routes>
  <Route element={<DefaultLayout headerComponent={<MyHeader />} />}>
    <Route path="/" element={<MyLogin />} />
    <Route path="/packages" element={<Packages />} />
  </Route>
</Routes>
```

Richiede il router e, sopra di sé, `ConfigProvider`, `LoadingProvider`, `AlertProvider` e `ModalProvider`, come nell'[Avvio rapido](#srcmainjsx).

**Alternativa:** monta tu stesso i singoli pezzi, una sola volta, vicino alla root del tuo layout:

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

Solo `Alert` e `Loading` sono esportati: la modal aperta con `useModal()` e i toast di Sileo che sostituiscono l'alert su mobile e tablet (`sileoToastEnabled: true`) sono disegnati solo da `DefaultLayout`. Se ti servono, usa la configurazione consigliata.

---

### AppHeader / Header

[→ AppHeader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/AppHeader.md) | [Header](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/SpotRfidHeader.md)

Barra superiore con il tuo logo, il titolo della pagina e i pulsanti opzionali di logout e indietro, guidata dalle props.

```jsx
import { AppHeader } from 'thecore-auth';
import CompanyLogo from './assets/company-logo.svg?react';

<AppHeader
  Logo={CompanyLogo}          // oppure logo="/assets/company-logo.png"; nessun logo di default
  title="Magazzino"           // default: il title della route corrente in configRoutes, poi firstPrivateTitle
  showLogout
  showBack
  logoutMessage="You signed out"
  logoutLabel="Sign out"
  backLabel="Back"
/>
```

In una sessione con backend token (autologin, senza login da credenziali) il pulsante di logout non compare mai, qualunque cosa dica `showLogout`. L'header è nascosto mentre l'app sta caricando.

**`Header` è deprecato**: usa `AppHeader`. `Header` mantiene il logo MyTrack e le sue regole, emette un solo warning in console per caricamento di pagina e viene rimosso nella 1.0.0.

---

### Input / InputLabel

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/Input.md) | [InputLabel](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/InputLabel.md)

Componenti base per input e label dei form.

```jsx
import { Input, InputLabel } from 'thecore-auth';

<InputLabel label="Nome" labelId="nome" />
<Input
  inputId="nome"
  inputType="text"
  inputValue={nome}
  inputChange={(e) => setNome(e.target.value)}
  inputPlaceholder="Inserisci il tuo nome"
/>
```

---

### InputDate / InputStartEndDate

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/InputDate.md) | [InputStartEndDate](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/InputStartEndDate.md)

Componenti per la selezione di una data singola o un intervallo di date.

```jsx
import { InputDate, InputStartEndDate } from 'thecore-auth';

// Data singola
<InputDate
  id="data"
  name="data"
  value={data}
  onChange={(e) => setData(e.target.value)}
  title="Seleziona data"
/>

// Intervallo di date
<InputStartEndDate
  startId="inizio"
  endId="fine"
  startValue={dataInizio}
  endValue={dataFine}
  onChange={handleChange}
  startTitle="Dal"
  endTitle="Al"
/>
```

---

### FileDropzone

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/FileDropzone.md)

Area di upload file con drag-and-drop.

```jsx
import { FileDropzone } from 'thecore-auth';

<FileDropzone
  id="upload"
  onFilesSelect={(files) => console.log(files)}
/>
```

---

### SwitchRadio

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/SwitchRadio.md)

Toggle switch (controllato o non controllato).

```jsx
import { SwitchRadio } from 'thecore-auth';

<SwitchRadio value={attivo} onChange={(val) => setAttivo(val)} aria-label="Notifiche" />
```

---

### RangeCard

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/RangeCard.md)

Una card con titolo, uno slider di tipo range che mostra il proprio valore sopra il cursore e un pulsante salva (controllata).

```jsx
import { RangeCard } from 'thecore-auth';

<RangeCard
  title="Luminosità"
  min={0}
  max={100}
  step={5}
  value={luminosita}
  onChange={setLuminosita}
  onSave={(value) => salvaLuminosita(value)}
  saveLabel="Salva"
  show
/>
```

---

### SingleSelect / MultiSelect

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/SingleSelect.md) | [MultiSelect](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/MultiSelect.md)

Componenti dropdown per selezione singola o multipla.

```jsx
import { SingleSelect, MultiSelect } from 'thecore-auth';

// Selezione singola
<SingleSelect
  options={[{ label: 'Italia', value: 'IT' }, { label: 'Francia', value: 'FR' }]}
  value={selezionato}
  onChange={setSelezionato}
/>

// Selezione multipla
<MultiSelect
  label="Paesi"
  items={paesi}
  value={paesiSelezionati}
  displayKey="label"
  valueKey="value"
  idKey="id"
  updateFilter={setPaesiSelezionati}
/>
```

---

### Loading / LoadingComponent / Loader / LogoLoader

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/Loading.md) | [LoadingComponent](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/LoadingComponent.md) | [Loader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/Loader.md) | [LogoLoader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/LogoLoader.md)

Componenti per gli stati di caricamento. `Loading` e `LoadingComponent` mostrano "Caricamento..." a meno che tu non imposti un altro testo, e gli screen reader li annunciano. `Loader` mostra un logo dentro un anello che gira: anche lui viene annunciato, resta visibile durante l'autologin, si adatta agli schermi stretti e bassi se non imposti `containerSize`, e con il movimento ridotto attivo l'anello sta fermo e il logo pulsa lentamente.

```jsx
import { Loader } from 'thecore-auth';

<Loader
  Logo={MioLogo}
  spinnerColor="#3b82f6"
  containerSize="h-80 w-80"
/>
```

Con `PackageRoutes`, ogni caricamento a schermo intero (login e autologin compresi) mostra `Loader` con il logo della pagina di login, senza dover passare nulla. `loaderProps` cambia `gradients`, `spinnerColor` e `text` (nessuno di default): i colori predefiniti seguono l'icona del pacchetto. Le loading props configurano lo spinner e qui vengono ignorate. Un `defaultComponent` di `LoadingProvider` sostituisce il loader, ad esempio per [mantenere lo spinner](docs/it/routing/PackageRoutes.md#mantenere-lo-spinner). Con le tue rotte lo spinner resta.

```jsx
<PackageRoutes
  logoImg={Logo}
  loaderProps={{ spinnerColor: '#60A5FA', gradients: ['bg-gradient-to-br from-blue-500 via-blue-400 to-blue-200'] }}
/>
```

---

### ConfigFileReaderAllBrowser / ConfigFileReader

[→ ConfigFileReaderAllBrowser](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/ConfigFileReaderAllBrowser.md) | [ConfigFileReader](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/ConfigFileReader.md)

Chiede all'utente un file `config.json`, ad esempio la [configurazione del dispositivo](#configprovider--useconfig). `title`, `iosHint` e `buttonLabel` sostituiscono i testi italiani predefiniti, quindi il componente funziona in qualsiasi lingua.

```jsx
import { ConfigFileReaderAllBrowser, useConfig } from 'thecore-auth';

const { saveDeviceConfig } = useConfig();

<ConfigFileReaderAllBrowser
  handleFileChange={(event) => saveDeviceConfig(event.target.files[0])}
  title={<>Select the device <strong>config.json</strong></>}
  iosHint="On iPhone/iPad, save the file in the Files app first."
  buttonLabel="Choose file"
/>
```

**`ConfigFileReader` è deprecato**: usa `ConfigFileReaderAllBrowser`. Scrive un warning in console per ogni caricamento di pagina e viene rimosso nella 1.0.0.

---

### Alert

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/components/Alert.md)

Banner di notifica controllato da `AlertProvider`. `DefaultLayout` lo renderizza quando viene chiamato `activeAlert`; con le tue rotte, vedi [Usare le proprie rotte](#usare-le-proprie-rotte).

---

### AuthPage / AuthAdmin

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/middlewares/AuthPage.md) | [AuthAdmin](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/middlewares/AuthAdmin.md)

Guard di rotta per l'autenticazione e i ruoli admin.

```jsx
import { AuthPage, AuthAdmin } from 'thecore-auth';

// Nelle tue rotte:
{ path: '/dashboard', element: <AuthPage><Dashboard /></AuthPage> }
{ path: '/admin', element: <AuthAdmin><PannelloAdmin /></AuthAdmin> }
```

---

## Hook

### useStorage

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useStorage.md)

Stato sincronizzato con `localStorage`.

```jsx
import { useStorage } from 'thecore-auth';

const [tema, setTema, rimuoviTema] = useStorage('chiaro', 'app-tema');
```

| Parametro | Tipo | Descrizione |
|-----------|------|-------------|
| `initialValue` | `any` | Valore di default se la chiave non esiste |
| `itemKey` | `string` | Chiave localStorage |

Restituisce `[state, setState, remove]`.

---

### useAuthStorage

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useAuthStorage.md)

Gestisce `accessToken` e `user` nel localStorage. Ogni chiamante condivide la stessa copia: un login, un rinnovo, un logout o un 401 raggiungono tutti i componenti montati contemporaneamente.

```jsx
import { useAuthStorage } from 'thecore-auth';

const { token, user, setToken, setUser, storageLogout } = useAuthStorage();
```

---

### useIndexedDB

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useIndexedDB.md)

Operazioni CRUD complete su un object store di IndexedDB.

```jsx
import { useIndexedDB } from 'thecore-auth';

const db = useIndexedDB('mioDatabase', 'mioStore');

await db.set({ id: 1, nome: 'Elemento' });
const elemento = await db.get(1);
await db.remove(1);
```

| Metodo | Descrizione |
|--------|-------------|
| `get(key)` | Legge un record tramite chiave |
| `getAll()` | Legge tutti i record |
| `set(data)` | Scrive un record |
| `setWithAutoId(data)` | Scrive con ID auto-generato |
| `remove(id)` | Elimina un record tramite ID |
| `clear()` | Elimina tutti i record |
| `isReady` | `boolean` — il DB è pronto |

---

### useForm

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useForm.md)

Gestione dello stato del form con supporto all'upload di file.

```jsx
import { useForm } from 'thecore-auth';

const { values, handleChange, files, addFiles, resetForm } = useForm({
  nome: '',
  email: ''
});

<input
  value={values.nome}
  onChange={(e) => handleChange('nome', e.target.value)}
/>
```

| Valore restituito | Tipo | Descrizione |
|-------------------|------|-------------|
| `values` | `object` | Valori correnti del form |
| `handleChange(field, value)` | `function` | Aggiorna un campo |
| `files` | `object` | File per nome campo |
| `previews` | `object` | URL di anteprima per i file immagine |
| `addFiles(field, fileList)` | `function` | Aggiunge file a un campo |
| `replaceFiles(field, fileList)` | `function` | Sostituisce i file di un campo |
| `removeFile(field, index)` | `function` | Rimuove un file per indice |
| `setValues` | `function` | Sovrascrive l'intero stato del form |
| `resetForm()` | `function` | Ripristina i valori iniziali |

---

### useDevice

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useDevice.md)

Rileva il tipo di dispositivo, il sistema operativo e il browser dell'utente.

```jsx
import { useDevice } from 'thecore-auth';

const { isMobile, isDesktop, os, browser } = useDevice();
```

| Valore restituito | Tipo | Descrizione |
|-------------------|------|-------------|
| `type` | `string` | `'mobile'`, `'tablet'` o `'desktop'`, oppure l'altro tipo di dispositivo del parser (`'smarttv'`, `'console'`, `'wearable'`, `'xr'`, `'embedded'`) |
| `os` | `string` | Nome del sistema operativo |
| `browser` | `string` | Nome del browser |
| `vendor` | `string` | Produttore del dispositivo |
| `model` | `string` | Modello del dispositivo |
| `isMobile` | `boolean` | — |
| `isTablet` | `boolean` | — |
| `isDesktop` | `boolean` | `true` quando non è né mobile né tablet (inclusi smart TV, console, ecc.) |
| `isIPhone` | `boolean` | — |
| `isIPad` | `boolean` | — |
| `isAndroid` | `boolean` | — |

---

### useEnvironmentInfo

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useEnvironmentInfo.md)

Legge i segnali del browser/dispositivo che non richiedono un prompt di permesso (hardware, locale, connettività, preferenze media-query, stima dello storage). Ogni lettura viene loggata in console solo quando `environmentInfoLog` è `true` in `config.json`; se la chiave manca o è `false`, l'hook continua a funzionare normalmente e resta semplicemente silenzioso.

```jsx
import { useEnvironmentInfo } from 'thecore-auth';

const { hardwareConcurrency, language, isOnline, connection, capabilities } = useEnvironmentInfo();
```

| Valore restituito | Tipo | Descrizione |
|-------------------|------|-------------|
| `hardwareConcurrency`, `deviceMemory`, `maxTouchPoints`, `cookieEnabled`, `screen`, `userAgentData` | — | Valori statici, calcolati una sola volta |
| `capabilities` | `object` | Flag di presenza: `bluetooth`, `usb`, `serial`, `hid`, `wakeLock`, `share`, `clipboard`, `serviceWorker`, `gpu`, `gamepads`, `geolocation`, `permissions`, `xr` |
| `language`, `languages`, `timeZone`, `locale` | — | Rilette su `languagechange` |
| `devicePixelRatio` | `number` | Riletto su `resize` |
| `orientation` | `object` | Riletto su `screen.orientation` `change` |
| `isOnline` | `boolean` | Riletto su `online`/`offline` |
| `connection` | `object \| undefined` | Snapshot di `navigator.connection`, riletto sul suo evento `change` |
| `prefersColorSchemeDark`, `prefersReducedMotion`, `prefersContrastMore`, `forcedColorsActive`, `prefersReducedData`, `isStandalonePwa` | `boolean` | Preferenze media-query, ognuna indipendentemente reattiva |
| `storageUsage`, `storageQuota`, `refreshStorageEstimate` | — | `navigator.storage.estimate()`, letto una volta al mount; chiamare `refreshStorageEstimate()` per rileggere |

---

### useOrientation

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useOrientation.md)

Rileva l'orientamento portrait o landscape.

```jsx
import { useOrientation } from 'thecore-auth';

const orientamento = useOrientation(); // 'portrait' | 'landscape'
```

---

### useViewportHeight

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useViewportHeight.md)

Legge l'altezza effettiva del viewport e la espone come variabile CSS `--vh`.

```jsx
import { useViewportHeight } from 'thecore-auth';

const { height, vh } = useViewportHeight({ getValues: true });
```

---

### useSafeArea

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useSafeArea.md)

Aggiunge la classe `with-safe-area` al `<body>` sui dispositivi con notch o safe area (iPhone X+, ecc.).

```jsx
import { useSafeArea } from 'thecore-auth';

useSafeArea(['/login']); // esclude questi percorsi
```

---

### useClickOutside

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useClickOutside.md)

Esegue una callback quando l'utente clicca al di fuori di un elemento referenziato.

```jsx
import { useClickOutside } from 'thecore-auth';
import { useRef } from 'react';

const ref = useRef();
useClickOutside(ref, () => setAperto(false));

<div ref={ref}>...</div>
```

---

### UsePageTitle

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/UsePageTitle.md)

Aggiorna automaticamente `document.title` in base alla rotta corrente.

```jsx
import { UsePageTitle } from 'thecore-auth';

// All'interno del tuo componente layout:
UsePageTitle(rotte, 'La mia App');
```

---

### useToast

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/hooks/useToast.md)

Notifiche toast ottimizzate per mobile tramite la libreria Sileo.

```jsx
import { useToast } from 'thecore-auth';

const toast = useToast();

toast.success('Salvato!', 'Le modifiche sono state salvate.');
toast.error('Errore', 'Qualcosa è andato storto.');
toast.info('Avviso', 'Controlla il form.');
toast.warning('Attenzione', 'Questa azione non può essere annullata.');

// Toast con promise
toast.promise(fetchData(), {
  loading: 'Caricamento...',
  success: 'Completato!',
  error: 'Fallito'
});
```

I toast vengono caricati on demand: la libreria Sileo viene scaricata in un chunk dedicato con il primo toast (o all'avvio quando `sileoToastEnabled` è `true`), quindi non fa parte del JavaScript iniziale della tua app. Se la tua app è una PWA, assicurati che il service worker metta in precache quel chunk come ogni altro (`vite-plugin-pwa` lo fa di default). Se il chunk non può essere caricato, il toast viene scartato con un solo `console.warn` e il toast successivo riprova; `promise` si risolve comunque con l'esito originale.

---

## Funzioni di utilità

### Utilità per le date

[→ Riferimento completo](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/utils/dateUtils.md) | [fetchAxiosConfig](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/utils/fetchAxiosConfig.md)

```jsx
import {
  toDatetimeLocalValue,
  setTime,
  subtractDays,
  parseUtcToLocal,
  toDateValue
} from 'thecore-auth';

toDatetimeLocalValue(new Date());        // "2025-01-15T14:30"
toDateValue(new Date());                  // "2025-01-15"
setTime(new Date(), 9, 0, 0);            // Date alle 09:00:00
subtractDays(new Date(), 7);              // 7 giorni fa
parseUtcToLocal('2025-01-15T12:00:00Z'); // Date che segna le 12:00 locali (orario UTC)
```

---

## Dipendenze condivise e interne

thecore-auth divide le proprie dipendenze in due tipi ([ADR 0004](docs/it/adr/0004-shared-dependencies-are-peer-dependencies.md)):

- **Condivise**: l'app host e thecore-auth devono usare una **singola copia**, perché il pacchetto porta un contesto React o uno stato che deve essere unico. Le dipendenze condivise sono `peerDependencies`. npm ≥ 7 le installa automaticamente, e un'app host su un'altra major fallisce a `npm install` (ERESOLVE) invece che a runtime.
- **Interne**: thecore-auth le usa per il proprio lavoro. Una seconda copia costa solo peso. Sono normali `dependencies`.

| Dipendenza | Tipo | Riesportata da thecore-auth | Cosa fa l'app host |
|---|---|---|---|
| `react`, `react-dom` | Condivisa (peer, `^19`) | `ReactDOM` (export di default di `react-dom`) | Le dichiara, come ogni app React |
| `react-router-dom` | Condivisa (peer, `^7.18.5`) | **L'intera API** (`BrowserRouter`, `Navigate`, `useSearchParams`, …) | Importa il router da `thecore-auth`; **non** aggiunge `react-router-dom` al proprio `package.json` |
| `axios` | Interna | `axios` | Usa il re-export, oppure `fetchAxiosConfig` per l'istanza configurata |
| `react-icons` | Interna | No | Se usa icone, dichiara da sé `react-icons` `^5`; npm installa una sola copia |
| `jwt-decode` | Interna | No | Nulla |
| `sileo`, `ua-parser-js` | Interna (peer opzionali dalla 1.0.0) | No | Nulla fino alla 1.0.0: vedi [Aggiornamento alla 1.0.0](#aggiornamento-alla-100) |
| `@tailwindcss/vite` | Interna (plugin di build, non usato a runtime) | No | Nulla |

Importa il router dal pacchetto, così l'app e thecore-auth condividono un unico contesto Router:

```jsx
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useSearchParams
} from 'thecore-auth';
```

Ogni export di `react-router-dom` è disponibile da `thecore-auth`. Un secondo `react-router-dom` nell'app host significa due contesti Router: un `useNavigate` di una copia non vede il `<BrowserRouter>` dell'altra, e l'app fallisce con "useNavigate() may be used only in the context of a <Router>".

**Migrare un'app che dichiara `react-router-dom`:** rimuovilo dal `package.json` dell'app, sostituisci `from 'react-router-dom'` con `from 'thecore-auth'` ed esegui `npm install`. Un'app su un'altra major del router riceve un errore ERESOLVE all'installazione finché non passa alla v7. Lo stesso vale per un'app che fissa una versione della v7 precedente alla `7.18.5`, la più bassa senza advisory di sicurezza noti: anche in questo caso basta rimuovere `react-router-dom` dal suo `package.json`.

### Per gli agenti AI nelle app host

Incolla questo blocco nell'`AGENTS.md` / `CLAUDE.md` dell'app host:

```markdown
## Dipendenze di thecore-auth
- Importa ogni simbolo di React Router (`BrowserRouter`, `Routes`, `Navigate`, `useNavigate`,
  `useSearchParams`, …) da `thecore-auth`, mai da `react-router-dom`.
- Non aggiungere `react-router-dom` al package.json di questa app: thecore-auth lo dichiara come
  peer dependency e npm installa l'unica copia che entrambi usano. Due copie significano due
  contesti Router.
- `react` e `react-dom` restano dichiarati dall'app (`^19`).
- `react-icons`: se l'app usa icone, dichiara `react-icons` `^5` (stessa major di thecore-auth).
- `axios`: usa il re-export di `axios` o `fetchAxiosConfig` da `thecore-auth`.
```

---

## Aggiornamento alla 1.0.0

thecore-auth segue il semver dalla 0.1.0 ([ADR 0009](docs/it/adr/0009-public-api-and-semver-contract.md)): una patch corregge soltanto, una minor aggiunge o depreca, e nessuna delle due rompe la tua app host. Con `"thecore-auth": "^0.1.0"` npm installa da sé le nuove patch, mentre una nuova minor 0.x aspetta che tu alzi il range. La 1.0.0 è la prima versione con breaking change: sono elencate qui sotto, annunciate ora così puoi prepararti sulla linea 0.x. Ogni voce dice cosa fare; ogni passo si può fare già oggi, tranne dove dice "dopo l'aggiornamento".

| Cosa cambia nella 1.0.0 | Cosa fa la tua app host |
|---|---|
| **`tokenLog` viene rimossa** da `config.json`. Deprecata dalla 0.0.231, non ha già alcun effetto. | Elimina la chiave da `config.json`. Fattibile già oggi. |
| **Un `trustedOrigins` assente significa `[]`**: la credenziale corrente (token di sessione o backend token) va solo all'origine di `baseUri` ([ADR 0012](docs/it/adr/0012-trusted-origins.md)). | Aggiungi `trustedOrigins` a `config.json`, elencando ogni altro backend che chiami con un'istanza creata da `createAxiosInstances` o `fetchAxiosConfig` (`[]` se nessuno). Fattibile già oggi, e restringe già il token. |
| **`fetchAxiosConfig` richiede la config** ([ADR 0014](docs/it/adr/0014-axios-reads-the-effective-config.md)): non legge più `/config.json`, e una chiamata senza `config` registra un errore e restituisce `undefined`. Deprecata dalla 0.0.238, una chiamata di questo tipo scrive un warning in console una volta per caricamento di pagina. `createAxiosInstances` non cambia. | Se chiami `fetchAxiosConfig` direttamente, passa `{ config: useConfig() }` come quinto argomento. Fuori da React, carica tu la config e passa l'intero oggetto. Fattibile già oggi, e l'istanza segue quindi anche la configurazione del dispositivo. |
| **`sileo` e `ua-parser-js` diventano peer dependency opzionali** ([ADR 0013](docs/it/adr/0013-toast-library-loaded-on-demand.md)): npm non le installa più insieme a thecore-auth. | Se usi i toast (`sileoToastEnabled: true`, oppure `useToast`), aggiungi `sileo` al tuo `package.json`. Se usi `useDevice`, oppure i toast senza `customDeviceType`, aggiungi `ua-parser-js`. Altrimenti non fare nulla: escono dalle tue dipendenze runtime e dal tuo SBOM. |
| **`ConfigFileReader` viene rimosso** ([ADR 0016](docs/it/adr/0016-product-components-leave-at-1-0-0.md)). Deprecato dalla 0.0.238, scrive un warning in console una volta per caricamento di pagina. | Renderizza al suo posto [`ConfigFileReaderAllBrowser`](docs/it/components/ConfigFileReaderAllBrowser.md): apre da sé il selettore di file del browser e passa l'evento `change` a `handleFileChange`, quindi leggi il file da `event.target.files[0]`. Fattibile già oggi. |
| **`Header` viene rimosso** ([ADR 0016](docs/it/adr/0016-product-components-leave-at-1-0-0.md)). Deprecato dalla 0.0.238, scrive un warning in console una volta per caricamento di pagina. | Renderizza [`AppHeader`](docs/it/components/AppHeader.md) con il tuo logo. Per mantenere le regole di `Header`, passa `showLogout` su `home/:id` e `showBack` altrove. Fattibile già oggi. |
| **`showHeaderButton` esce da `config.json`** ([ADR 0016](docs/it/adr/0016-product-components-leave-at-1-0-0.md)). Deprecata dalla 0.0.238, scrive un warning in console una volta per caricamento di pagina quando è presente nella configurazione effettiva. | Se la tua app ha ancora bisogno dell'impostazione, leggila con la tua gestione della configurazione e passala ad `AppHeader` come `showBack`; poi elimina la chiave. Fattibile già oggi. |
| **`CardInputRange` viene rimosso** ([ADR 0016](docs/it/adr/0016-product-components-leave-at-1-0-0.md)). Deprecato dalla 0.0.238, scrive un warning in console una volta per caricamento di pagina. | Usa [`RangeCard`](docs/it/components/RangeCard.md): `minReadingPower` → `min`, `maxReadingPower` → `max`, `stepRangePower` → `step`, `rangeValue` → `value`, `setRangeValue` → `onChange`, `handleClick` → `onSave`, e passa `title="Configurazione Potenza"`. Fattibile già oggi. |
| **`CardInputTag` viene rimosso** ([ADR 0016](docs/it/adr/0016-product-components-leave-at-1-0-0.md)). Deprecato dalla 0.0.238, scrive un warning in console una volta per caricamento di pagina. thecore-auth non ha un sostituto. | Copia [`CardInputTag`](docs/it/components/CardInputTag.md) nella tua app insieme a `InputGroup`, che renderizza (per SPOT RFID, in `@dev/spot-rfid`), e importalo da lì. Fattibile già oggi. |
| **`InputGroup` viene rimosso** ([ADR 0016](docs/it/adr/0016-product-components-leave-at-1-0-0.md)). Deprecato dalla 0.0.238, scrive un warning in console una volta per caricamento di pagina. thecore-auth non ha un sostituto. | Copia [`InputGroup`](docs/it/components/InputGroup.md) nella tua app (per SPOT RFID, in `@dev/spot-rfid`) e importalo da lì. Fattibile già oggi. |
| **Le variabili CSS `--color-spot-rfid-input-border`, `--shadow-spot-rfid-input` e `--shadow-spot-rfid-error` vengono rimosse** insieme a `InputGroup`, il loro unico utilizzatore. Deprecate dalla 0.0.238 solo nella documentazione: nessun warning può rilevare un override nel tuo CSS. | Se le sovrascrivi, definiscile con gli stessi nomi accanto alla tua copia di `InputGroup`, così i tuoi override continuano a funzionare. Altrimenti non fare nulla. |
| **Il login accessibile diventa l'unica pagina di login, sempre attivo** ([ADR 0018](docs/it/adr/0018-accessible-login-is-opt-in.md)): contrasto più forte e controlli più grandi per tutte le app host. `accessibleLogin` esce da `config.json`, e una chiave lasciata lì viene ignorata: `false` non ripristina il vecchio aspetto. `passwordReveal` resta. Annunciato solo nella documentazione, senza warning in console. | Imposta subito `accessibleLogin: true` per provare la nuova pagina di login. Se vuoi il controllo per mostrare la password, aggiungi `passwordReveal: "timed"` o `"toggle"`; sui terminali condivisi lascialo disattivato. Dopo l'aggiornamento, elimina `accessibleLogin` da `config.json`. Per mantenere il vecchio colore del bordo e le vecchie dimensioni, imposta le [variabili CSS](docs/it/css/css-variables.md#login-accessibile); il segnaposto più scuro non ha una variabile propria. |
| **`SmartLogin` viene rimosso** ([ADR 0018](docs/it/adr/0018-accessible-login-is-opt-in.md)). Deprecato dalla 0.1.0, renderizza `Login` e scrive un warning in console una volta per caricamento di pagina. | Usa `Login`, oppure `loginProps` di `PackageRoutes` sulle rotte predefinite: `overlayOpacity` → `backgroundOpacity`, `overlayColor` → `backgroundColor`, e aggiungi `showDivider` e `animateEntrance` per mantenere la linea e l'animazione. Vedi [Passare a Login](docs/it/pages/SmartLogin.md#passare-a-login). Fattibile già oggi. |
| **Le variabili CSS `--height-card-form-landscape`, `--login-logo-landscape-width` e `--login-logo-landscape-max-width` vengono rimosse.** Nessuna regola del pacchetto le legge, quindi già oggi non hanno alcun effetto. Deprecate dalla 0.1.0 solo nella documentazione: nessun warning può rilevare un override nel tuo CSS. | Eliminale dal tuo CSS: la pagina di login non cambia. Se le leggono regole tue, definiscile nel tuo CSS. Fattibile già oggi. |
| **`backendToken` e l'autologin non cambiano.** | Nulla. Vengono deprecati in una successiva minor 1.x, una volta rilasciati i metodi di login sicuri che li sostituiscono: quella minor indica la sostituzione e registra un warning, e solo una major successiva li rimuove. |

**Se non puoi aggiornare**: l'ultima versione 0.x avvia la linea di manutenzione 0.x, che riceve correzioni di sicurezza e di bug critici fino a cinque anni (vedi [`SECURITY.md`](docs/it/SECURITY.md) per il periodo esatto). Resta sull'ultima versione 0.x.

---

## Release evidence

Ogni versione pubblicata su npm ha una GitHub Release `vX.Y.Z` che porta la propria **release evidence**
([ADR 0008](docs/it/adr/0008-release-evidence.md)), sette file tutti prodotti dalla run che l'ha pubblicata:

| Asset | Contenuto |
|---|---|
| `thecore-auth-X.Y.Z.cdx.json` | SBOM runtime (CycloneDX) delle `dependencies` |
| `thecore-auth-X.Y.Z.cdx.json.sha256` | Il suo checksum, in formato `sha256sum` |
| `thecore-auth-X.Y.Z-junit.xml` | Report dei test (JUnit XML) |
| `thecore-auth-X.Y.Z-coverage-summary.json` | Riepilogo della coverage (istanbul `json-summary`) |
| `thecore-auth-X.Y.Z.vex.cdx.json` | Statement VEX (CycloneDX) per gli advisory che non riguardano thecore-auth |
| `thecore-auth-X.Y.Z-audit.json` | Report di audit (JSON): ogni advisory su una dipendenza runtime, se uno statement VEX lo copre, e gli statement applicati |
| `thecore-auth-X.Y.Z-licences.json` | Report delle licenze (JSON): versione, licenza, verdetto e motivo per ogni dipendenza runtime |

Prima che qualsiasi cosa arrivi su npm, la run di publish verifica l'SBOM (presente, corrispondente al suo `.sha256`,
CycloneDX, relativo a questo pacchetto e a questa versione), esegue l'audit delle dipendenze runtime
per advisory di qualsiasi severità
([ADR 0011](docs/it/adr/0011-audit-every-severity-with-vex.md)), controlla le loro licenze ed esegue
lint e test con le soglie di coverage al 100%. Un controllo rosso ferma la run: nulla arriva su npm.
L'SBOM nella Release è lo stesso file che quei controlli hanno giudicato.

La run archivia poi i sette file in una Release in **draft** e carica la versione su npm come
**staged version**, che nessuno può installare finché il maintainer non la approva con la 2FA
([ADR 0017](docs/it/adr/0017-trusted-staged-publishing.md)). Dopo l'approvazione, la run controlla che
npm serva lo stesso tarball che ha messo in stage e rende pubblica la Release. Il workflow non
possiede alcun token npm: npm lo riconosce dalla sua identità GitHub (trusted publishing). Un upload
fallito ferma la run prima dello stage, quindi nessuna versione è su npm senza che la sua evidence sia
archiviata.

Un advisory supera l'audit solo quando `vex.cdx.json`, nella root del repository, contiene uno
statement che lo riguarda: l'id dell'advisory (`GHSA-…`), il pacchetto come purl npm in `affects`,
`analysis.state` (`not_affected` e `false_positive` lo risolvono), `analysis.justification`,
`analysis.detail` e la proprietà `thecore:expires` (`YYYY-MM-DD`). Uno statement scaduto o incompleto
fa fallire l'audit. La Release porta il file VEX letto dalla run di publish, così un'app host può
usare i suoi statement nella propria gestione delle vulnerabilità.

Per verificare un SBOM scaricato, tieni entrambi i file nella stessa cartella ed esegui:

```bash
sha256sum -c thecore-auth-X.Y.Z.cdx.json.sha256
# thecore-auth-X.Y.Z.cdx.json: OK
```

Anche il tarball npm porta la provenance: `npm audit signatures` nell'app host verifica che sia stato
costruito dal workflow di publish di questo repository.

Rieseguire il workflow è sicuro: agisce in base a ciò che trova.

| Versione su npm | Release `vX.Y.Z` | Cosa fa la run |
|---|---|---|
| no | nessuna | Crea il draft, mette in stage la versione, attende l'approvazione fino a 30 minuti, rende pubblica la Release |
| no | draft, non segnato come staged | Cancella il draft e lo ricrea, poi come sopra |
| no | draft segnato come staged | Nulla, e la run termina verde: la versione attende l'approvazione |
| no | pubblica | Fallisce: quella Release non può contenere l'evidence di questa run |
| sì | draft completo (sette asset caricati) | Rende pubblico quel draft, senza toccarne gli asset; fallisce se è segnato con un'integrity diversa |
| sì | draft incompleto | Fallisce ed elenca cosa manca |
| sì | pubblica | Nulla, e la run termina verde |
| sì | nessuna | Crea la Release con l'evidence di questa run, sul commit che ha pubblicato la versione |

Il workflow cancella solo i draft non segnati come staged, mai una Release pubblica o un tag. Le run si
aspettano a vicenda, e una run si ferma se npm o GitHub non rispondono.

Le Release precedenti restano com'erano: da `v0.0.227` a `v0.0.229` portano solo `sbom.cdx.json`,
e quelle fino a `v0.0.238` non hanno né il report di audit né quello delle licenze.

---

## Sicurezza

- **Segnala una vulnerabilità** in privato, come descritto in [`SECURITY.md`](docs/it/SECURITY.md):
  GitHub private vulnerability reporting, oppure email. Non aprire una issue pubblica. `SECURITY.md`
  indica anche le versioni supportate e il support period.
- **[Gestione delle vulnerabilità](docs/it/security/vulnerability-handling.md)**: come una
  segnalazione viene triagiata, corretta e divulgata, come vengono avvisati i downstream product e il
  percorso dell'art. 14 del Cyber Resilience Act.
- **[Threat model](docs/it/security/threat-model.md)**: i rischi che thecore-auth accetta (token di
  sessione in `localStorage`, `backendToken` pubblico) e mitiga (nessun token in console, origini
  fidate, supply chain), e cosa chiede ciascuno alla tua app host e al tuo backend. Leggilo prima di
  andare in produzione: in breve, servi una Content Security Policy rigorosa, non renderizzare mai
  HTML non sanificato, aggiungi `trustedOrigins` a `config.json` e usa `backendToken` solo con
  `autoLogin`.

---

## Personalizzazione CSS

Sovrascrivi i design token del pacchetto nel tuo file CSS:

```css
:root {
  /* Colori brand */
  --color-primary: #3b82f6;
  --color-primary-hover: #2563eb;
  --color-primary-text: #ffffff;

  /* Colori alert */
  --color-danger: #ef4444;
  --color-success: #22c55e;
  --color-warning: #f59e0b;
  --color-info: #3b82f6;

  /* Dimensioni form di login */
  --height-card-form: auto;
  --width-card-form: 400px;
  --max-width-card-form: 90vw;
  --padding-input: 0.75rem 1rem;
  --input-radius: 0.5rem;

  /* Pulsanti */
  --padding-primary-button: 0.75rem 1.5rem;
  --radius-primary-button: 0.5rem;
}
```

---

## Setup del deploy (`setup-deploy`)

`npx setup-deploy`, eseguito nella root dell'app host, crea la cartella `installations/` (file Docker,
`abslabs_dev/docker_host`, `abslabs_dev/docker.env`) e copia il template GitLab CI del pacchetto in
`.gitlab-ci.yml`. Rieseguirlo aggiorna al template un `.gitlab-ci.yml` esistente.

Il template esegue tre job sul branch `release/3`, quando `package.json` cambia:

| Job | Immagine | Cosa fa |
|-----|----------|---------|
| `bundle` | `$NODE_IMAGE` (`node:26-alpine`) | Scrive `.npmrc`, esegue `npm ci` e la build di produzione, passa `dist/` come artefatto. |
| `build` | `docker:28.0.4` | Costruisce l'immagine nginx (`installations/Dockerfile`, `nginx:1.30-alpine`) a partire da `dist/` e la pubblica sul registry. |
| `deploy` | `docker:28.0.4` | Avvia l'immagine su ogni host di deploy. |

`npm ci` installa esattamente le versioni presenti in `package-lock.json`, quindi l'app host deve
committare il proprio lockfile; il template non lo elimina più. La versione di Node è la variabile
`NODE_IMAGE` in cima al template.

Il job `deploy` si collega via SSH a ogni host elencato in un file `installations/*/docker_host`. Legge
queste variabili CI/CD di GitLab:

| Variabile | Obbligatoria | Contenuto |
|-----------|--------------|-----------|
| `SSH_PRIVATE_KEY` | sì | Chiave privata che il runner usa per accedere agli host di deploy. |
| `SSH_KNOWN_HOSTS` | no (consigliata) | Righe `known_hosts` degli host di deploy. |

Con `SSH_KNOWN_HOSTS` impostata, il job verifica la chiave SSH di ogni host di deploy rispetto ad essa
(`StrictHostKeyChecking yes`): un host la cui chiave non corrisponde fa fallire il job prima che
venga inviato qualsiasi file o segreto. Senza (assente o vuota) il job accetta qualsiasi chiave host,
come le versioni precedenti del template, e registra un avviso.

Per valorizzarla, esegui da una rete fidata, una volta per ogni host di deploy, e incolla l'output
combinato come valore della variabile (tipo *Variable*; non serve mascherarla, perché le chiavi host
sono pubbliche):

```bash
ssh-keyscan -p <port> <host>
```

Quando la chiave di un host di deploy cambia, aggiorna la variabile.

---

## Esempio completo di app React

Di seguito un esempio minimo ma completo di un'applicazione React che usa `thecore-auth`.

### Struttura dei file

```
my-app/
├── public/
│   └── config.json
├── src/
│   ├── pages/
│   │   ├── Dashboard.jsx
│   │   └── Profilo.jsx
│   ├── components/
│   │   └── Header.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
└── package.json
```

### `public/config.json`

```json
{
  "baseUri": "https://api.esempio.it",
  "authenticatedEndpoint": "/auth/login",
  "usersEndpoint": "/auth/me",
  "heartbeatEndpoint": "/auth/refresh",
  "firstPrivatePath": "/dashboard",
  "firstPrivateTitle": "Dashboard",
  "defaultTitle": "La mia App",
  "infiniteSession": false,
  "timeDeducted": 60000,
  "renewTokenFromResponse": false,
  "alertTimeout": 4000,
  "axiosErrors": {
    "unauthorized": "La tua sessione è scaduta.",
    "notFound": "Pagina non trovata.",
    "defaultMessage": "Si è verificato un errore."
  },
  "clearLoginFormOnError": true,
  "autoLogin": false,
  "autoLoginCredentialFallback": false,
  "accessibleLogin": false,
  "passwordReveal": "never",
  "backendToken": "",
  "isDebug": false,
  "environmentInfoLog": false,
  "isDevelopment": false,
  "hasSessionKey": false,
  "appKey": "mia-app",
  "useCustomLoginTimeout": false,
  "customLoginTimeout": 10000,
  "stopLoaderOnFinish": true,
  "timerInfiniteSession": "",
  "customDeviceType": "",
  "sileoToastEnabled": false,
  "sileoToastConfig": {
    "position": "bottom-center",
    "options": {
      "fill": "#000000",
      "duration": 2000,
      "styles": {
        "title": "text-white font-semibold",
        "description": "text-white/75",
        "badge": "bg-white/20"
      }
    }
  },
  "pwa": {
    "enabled": false,
    "promptOnLoad": false,
    "customPrompt": false
  },
  "routes": [
    { "path": "/dashboard", "title": "Dashboard" },
    { "path": "/profilo", "title": "Profilo" }
  ],
  "configRoutes": []
}
```

### `src/index.css`

```css
@import url('../node_modules/thecore-auth/dist/thecore-auth.css');

:root {
  --color-primary: #6366f1;
  --color-primary-hover: #4f46e5;
  --color-primary-text: #ffffff;
}
```

### `src/main.jsx`

```jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  ConfigProvider,
  LoadingProvider,
  AlertProvider,
  AuthProvider,
  LoginFormProvider,
  ModalProvider
} from 'thecore-auth';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ConfigProvider>
        <LoadingProvider>
          <AlertProvider>
            <AuthProvider>
              <LoginFormProvider
                title="Bentornato"
                label="Indirizzo email"
                buttonText="Accedi"
              >
                <ModalProvider>
                  <App />
                </ModalProvider>
              </LoginFormProvider>
            </AuthProvider>
          </AlertProvider>
        </LoadingProvider>
      </ConfigProvider>
    </BrowserRouter>
  </StrictMode>
);
```

### `src/App.jsx`

```jsx
import { PackageRoutes, RouteProvider } from 'thecore-auth';

import Dashboard from './pages/Dashboard';
import Profilo from './pages/Profilo';
import Header from './components/Header';

const privateRoutes = [
  { path: '/profilo', element: <Profilo /> }
];

export default function App() {
  return (
    <RouteProvider privateRoutes={privateRoutes} publicRoutes={[]}>
      <PackageRoutes
        firstPrivateElement={<Dashboard />}
        headerComponent={<Header />}
        showHeaderOnLogin={false}
      />
    </RouteProvider>
  );
}
```

### `src/components/Header.jsx`

```jsx
import { useAuth, useNavigate, Link } from 'thecore-auth';

export default function Header() {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between' }}>
      <Link to="/dashboard">La mia App</Link>
      {isAuthenticated && (
        <nav style={{ display: 'flex', gap: '1rem' }}>
          <Link to="/profilo">Profilo</Link>
          <button onClick={handleLogout}>Esci</button>
        </nav>
      )}
    </header>
  );
}
```

### `src/pages/Dashboard.jsx`

```jsx
import { useAuth, useAlert, useLoading, useConfig } from 'thecore-auth';

export default function Dashboard() {
  const { isAuthenticated } = useAuth();
  const { activeAlert } = useAlert();
  const { setIsLoading } = useLoading();
  const { config } = useConfig();

  const handleAzione = async () => {
    setIsLoading(true);
    try {
      // simulazione chiamata API
      await new Promise((resolve) => setTimeout(resolve, 1500));
      activeAlert('success', 'Azione completata con successo!');
    } catch {
      activeAlert('danger', 'Qualcosa è andato storto.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <main style={{ padding: '2rem' }}>
      <h1>Dashboard</h1>
      <p>API: {config.baseUri}</p>
      <button onClick={handleAzione}>Esegui azione</button>
    </main>
  );
}
```

### `src/pages/Profilo.jsx`

```jsx
import { useForm, useAlert, useAuth } from 'thecore-auth';

export default function Profilo() {
  const { values, handleChange, resetForm } = useForm({ nome: '', bio: '' });
  const { activeAlert } = useAlert();
  const { createAxiosInstances } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const axios = createAxiosInstances();
    try {
      await axios.put('/profilo', values);
      activeAlert('success', 'Profilo aggiornato!');
    } catch {
      activeAlert('danger', 'Aggiornamento non riuscito.');
    }
  };

  return (
    <main style={{ padding: '2rem' }}>
      <h1>Profilo</h1>
      <form onSubmit={handleSubmit}>
        <div>
          <label>Nome</label>
          <input
            value={values.nome}
            onChange={(e) => handleChange('nome', e.target.value)}
          />
        </div>
        <div>
          <label>Bio</label>
          <textarea
            value={values.bio}
            onChange={(e) => handleChange('bio', e.target.value)}
          />
        </div>
        <button type="submit">Salva</button>
        <button type="button" onClick={resetForm}>Ripristina</button>
      </form>
    </main>
  );
}
```

---

## Variabili CSS

Tutti gli aspetti visivi del pacchetto sono controllati tramite proprietà CSS personalizzate.
Sovrascrivile nel tuo blocco `:root {}` dopo aver importato il CSS del pacchetto.

| Lingua | Link |
|--------|------|
| 🇬🇧 English | [docs/css-variables.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/css-variables.md) |
| 🇮🇹 Italiano | [docs/it/css/css-variables.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/css/css-variables.md) |
| 🇪🇸 Español | [docs/es/css-variables.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/css-variables.md) |

---

## Sistema Modal

Riferimento API completo, guida agli override di stile ed esempi d'uso per il sistema modal centralizzato (`useModal`, `openModal`, `closeModal`).

| Lingua | Link |
|--------|------|
| 🇬🇧 English | [docs/modal.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/modal.md) |
| 🇮🇹 Italiano | [docs/it/modal.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/it/modal.md) |
| 🇪🇸 Español | [docs/es/modal.md](https://github.com/SantiGalvan/thecore-auth/blob/main/docs/es/modal.md) |

---

## Repository

- GitHub: [https://github.com/SantiGalvan/thecore-auth](https://github.com/SantiGalvan/thecore-auth)
- npm: `npm install thecore-auth`

---

## Dev container

Chi contribuisce a questo repo (non chi consuma il pacchetto pubblicato) usa Odoo Project come
tracker delle issue di sprint, tramite la CLI [Odooly](https://pypi.org/project/odooly/). Vedi
`docs/agents/issue-tracker.md` e `docs/agents/release-tracking.md` per il flusso completo che
questa configurazione abilita.

Il devcontainer monta `~/.odooly/odooly.ini` **in sola lettura dall'host** — non viene mai copiato
nel filesystem del container né committato nel repo, perché contiene una API key Odoo personale.
Crealo sul tuo host (non dentro il container) prima di ricostruire:

```ini
[labs]
server = https://odoo.labs.bancolini.com
database = odoo
username = <il tuo login Odoo>
api_key = <la tua API key Odoo>
```

Poi esegui **"Dev Containers: Rebuild Container"**. Se il file manca, il container si costruisce
comunque, ma qualsiasi skill legata a Odoo si fermerà e ti chiederà di crearlo, senza mai chiederti
di incollare la key.

### Stato di Claude Code

Il devcontainer monta un volume Docker nominato (`thecore-auth-claude-config-<id>`) su
`/home/node/.claude`, così lo stato utente di Claude Code (plugin e marketplace installati, login,
memoria) sopravvive a **"Rebuild Container"**. Il plugin delle skill di Matt Pocock
(`skills-for-real-engineers`, dalla directory dei plugin di Anthropic) è dichiarato in
`.claude/settings.json`, quindi Claude Code propone di installarlo la prima volta che apri il repo e
lo segni come attendibile. Per ripartire da uno stato pulito di Claude Code, elimina quel volume da
Docker e ricostruisci il container.

### Strumenti di design

Il plugin di design [impeccable](https://impeccable.style) è dichiarato in `.claude/settings.json`,
quindi Claude Code propone di installarlo quando apri il repo e lo segni come attendibile. Per
installarlo a mano, esegui `/plugin install impeccable@thecore-auth`.

- **Versione fissata**: il progetto dichiara un proprio marketplace, `thecore-auth`, che fissa il
  plugin a un tag di release (`ref`) e a un commit (`sha`) revisionati. Il plugin esegue codice a
  ogni sessione e a ogni modifica, quindi una nuova versione arriva solo tramite una pull request
  che cambia entrambi i valori. Se avevi già installato `impeccable@impeccable` per conto tuo,
  disinstallalo: segue l'ultima versione.
- **Telemetria**: disattivata per l'intero progetto in `.impeccable/config.json`. Le impostazioni
  personali vanno in `.impeccable/config.local.json`, che git ignora insieme ai file di runtime del
  plugin.

Il dev container installa anche Chromium, per controllare a schermo le modifiche di layout. È solo uno
strumento di sviluppo: non è in `package.json`, né nel pacchetto pubblicato, né nella CI. Con
`npm run dev` in esecuzione, avvialo con:

```bash
chromium --headless --no-sandbox --remote-debugging-port=9222 http://localhost:5173/
```

Poi guidalo con il protocollo DevTools sulla porta 9222 e aspetta il form di login prima di fare uno
screenshot: l'opzione `--screenshot` cattura la pagina prima che React la renderizzi. Il container non
permette la sandbox di Chromium, da qui `--no-sandbox`: aprici solo l'app locale.

### Hook pre-commit di scansione dei segreti

`.githooks/pre-commit` scansiona le righe aggiunte di ogni commit alla ricerca di formati di token
noti e di valori `password`/`secret`/`token`/`api_key`/`backendToken` scritti in chiaro, e blocca il
commit indicando file, riga e nome del pattern. Il devcontainer lo attiva alla creazione; in
qualsiasi altro clone esegui una volta `git config core.hooksPath .githooks`. Per un falso positivo
confermato, aggiungi `secret-check: allow` in fondo a quella riga.
