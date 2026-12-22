# fetchAxiosConfig

> [English](../../utils/fetchAxiosConfig.md) | [Versión española](../../es/utils/fetchAxiosConfig.md)

## Panoramica

`fetchAxiosConfig` è una factory asincrona che crea un'istanza [Axios](https://axios-http.com/) preconfigurata. Legge `baseURL` e i messaggi di errore dalla config passata in `options.config` (con `AuthProvider`, la configurazione effettiva, configurazione del dispositivo inclusa) oppure, in sua assenza, da `/config.json`, inietta automaticamente il token JWT di accesso da `localStorage` in ogni richiesta e gestisce gli errori HTTP `401`, `404` e generici tramite un unico response interceptor.

Senza `options.config`, `/config.json` viene caricato una sola volta per pagina, anche quando più chiamate partono contemporaneamente. Ogni chiamata restituisce una nuova istanza Axios il cui response interceptor esegue le callback passate a **quella** chiamata, così pagine diverse (o un `AuthProvider` rimontato) hanno una propria gestione degli errori.

## Import

```js
import { fetchAxiosConfig } from 'thecore-auth';
```

## Funzioni

### `fetchAxiosConfig(alert, onUnauthorized, onNotFound, onGenericError, options?)`

Crea un'istanza Axios configurata per l'applicazione corrente, legata alle callback passate a questa chiamata.

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `alert` | `(type: string, message: string) => void` \| `undefined` | Callback invocato per mostrare una notifica di errore. `type` è sempre `'danger'`. Tipicamente la funzione `alert` di `useAlert`. |
| `onUnauthorized` | `() => void` \| `undefined` | Chiamato quando si riceve una risposta `401`. Usalo per reindirizzare l'utente alla pagina di login. |
| `onNotFound` | `(error: AxiosError) => void` \| `undefined` | Chiamato quando si riceve una risposta `404`. |
| `onGenericError` | `(error: AxiosError) => void` \| `undefined` | Chiamato per qualsiasi altro stato di errore HTTP. |
| `options` | `{ config?: object, onTokenRenewed?: (token: string) => void, getErrorMessage?: (status: number, error: AxiosError) => string \| null \| undefined, isStale?: () => boolean }` \| `undefined` | Opzionale; **`config` è obbligatorio da 1.0.0**. `config` è un intero oggetto di config, di solito `useConfig()`: se fornito, `baseUri`, `axiosErrors` e `trustedOrigins` vengono da lì e `/config.json` non viene recuperato (vedi **Configurazione effettiva** più sotto). `onTokenRenewed` viene chiamato con il valore dell'header `Token` di ogni risposta 2xx che ne porta uno. `getErrorMessage` decide il testo dell'alert di ogni risposta di errore (vedi sotto). `isStale` segnala la risposta di una sessione terminata (vedi sotto). Senza `config` la funzione legge `/config.json` come prima e registra un warning in console per ogni caricamento della pagina. |

**Restituisce:** `Promise<AxiosInstance>` — un'istanza Axios configurata per questo chiamante (`undefined` se `/config.json` non può essere caricato, o se la config non ha `axiosErrors`).

**Struttura della config** (`options.config` o `/config.json`):

```json
{
  "baseUri": "https://api.example.com",
  "trustedOrigins": ["https://reports.example.com"],
  "axiosErrors": {
    "unauthorized": "Sessione scaduta. Effettua nuovamente il login.",
    "notFound": "La risorsa richiesta non è stata trovata.",
    "defaultMessage": "Si è verificato un errore."
  }
}
```

`trustedOrigins` è opzionale (vedi **Origini fidate** più sotto).

**Comportamento del request interceptor:**
- Con `trustedOrigins` presente, una richiesta verso un'origine non fidata parte senza alcun header `Authorization` (anche uno impostato da te); le regole seguenti valgono solo per le origini fidate.
- Legge `accessToken` da `localStorage` (memorizzato come stringa JSON).
- Se il token esiste, imposta `Authorization: Bearer <token>` sulla richiesta.
- Se non esiste alcun token e non è già presente un header `Authorization`, lo rimuove completamente.

**Comportamento del response interceptor:**

| Stato | Azione |
|-------|--------|
| `2xx` con un header `Token` | Chiama `options.onTokenRenewed(token)` se fornito; la risposta viene restituita invariata |
| `401` | Rimuove `accessToken` da `localStorage`, chiama `alert('danger', unauthorized)`, chiama `onUnauthorized()` |
| `404` | Chiama `alert('danger', notFound)`, chiama `onNotFound(error)` |
| Altri errori | Chiama `alert('danger', defaultMessage + status + data.error)`, chiama `onGenericError(error)` |

Tutti i casi di errore rigettano nuovamente la promise, così il `.catch()` / `try-catch` del chiamante viene comunque eseguito.

**Risposte di una sessione terminata** (`options.isStale`): se fornito, viene chiamato all'arrivo di ogni risposta. Se restituisce `true`, la sessione per cui la richiesta era stata inviata è terminata (per esempio un logout, o un altro login, mentre la richiesta era in volo): l'interceptor salta ogni azione della tabella precedente (nessun `onTokenRenewed`, nessun alert, nessuna rimozione di `accessToken`, nessuna callback) e si limita a restituire la risposta o a rigettare di nuovo l'errore. `AuthProvider` lo passa per l'heartbeat, così una risposta tardiva dell'heartbeat non può terminare né sostituire la sessione successiva.

**Testi degli errori da codice** (`options.getErrorMessage`): se fornito, viene chiamato con lo status e l'errore axios completo (così i codici di errore nel body sono raggiungibili) nel momento di ogni alert di errore, e il suo valore restituito decide il testo:

| Valore restituito | Alert |
|-------------------|-------|
| Stringa non vuota | Mostrata così com'è, senza il suffisso dello status |
| `undefined` | Il testo di `config.json` della tabella precedente per quello status |
| `null` o `''` | Nessun alert |

Le callback, la rimozione del token su `401` e il rigetto avvengono in ogni caso.

```js
const axios = await fetchAxiosConfig(alert, onUnauthorized, undefined, undefined, {
  getErrorMessage: (status, error) => {
    if (status === 401) return t('errors.sessionExpired');
    if (error.response?.data?.code) return t(`errors.${error.response.data.code}`);
    return undefined; // keep the config.json text
  },
  config, // da useConfig()
});
```

```js
const axios = await fetchAxiosConfig(
  (type, msg) => showToast(type, msg),
  () => navigate('/login'),
  (err) => console.warn('Not found', err),
  (err) => console.error('Server error', err),
  { config },   // da useConfig()
);

const { data } = await axios.get('/users/me');
```

---

## Utilizzo

```jsx
import { fetchAxiosConfig, useAlert, useConfig, useNavigate } from 'thecore-auth';
import { useEffect, useState } from 'react';

function UserProfile() {
  const { alert } = useAlert();
  const config = useConfig();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const loadProfile = async () => {
      const axios = await fetchAxiosConfig(
        alert,
        () => navigate('/login'),   // redirect al login su 401
        (err) => console.warn('Not found:', err.response?.config?.url),
        (err) => console.error('Errore inatteso:', err),
        { config },                 // configurazione effettiva, obbligatoria da 1.0.0
      );

      const { data } = await axios.get('/users/me');
      setProfile(data);
    };

    loadProfile();
  }, []);

  if (!profile) return <p>Caricamento...</p>;

  return (
    <div>
      <h1>{profile.name}</h1>
      <p>{profile.email}</p>
    </div>
  );
}
```

## Note

- **Configurazione effettiva** (ADR 0014): `AuthProvider` passa la configurazione effettiva (la configurazione del bundle con sopra la configurazione del dispositivo) come `options.config` a ogni istanza che crea, comprese le proprie richieste, quindi una configurazione del dispositivo che imposta `baseUri`, `axiosErrors` o `trustedOrigins` sposta anche questi, e una configurazione del dispositivo da sola basta per fare login. Quando chiami `fetchAxiosConfig` direttamente, passa `{ config: useConfig() }` per ottenere lo stesso risultato; senza, l'istanza legge solo il `/config.json` del bundle. Un'istanza mantiene la config con cui è stata creata: dopo `saveDeviceConfig` o `clearDeviceConfig`, crea una nuova istanza.
- **`config` è obbligatorio da 1.0.0** (ADR 0014): il fetch di `/config.json` viene rimosso, e una chiamata senza `config` registra un errore e restituisce `undefined`. Fino ad allora una chiamata di questo tipo funziona come prima e registra un warning in console per ogni caricamento della pagina. Passa `{ config: useConfig() }` oggi e all'aggiornamento non cambia nulla. Fuori da React, dove `useConfig()` non è disponibile, carica tu la config e passa l'intero oggetto.
- **Un'istanza per chiamata, config caricata una sola volta**: `/config.json` viene recuperato una volta per caricamento della pagina e condiviso da tutte le chiamate; se il caricamento fallisce, la chiamata successiva lo recupera di nuovo. Ogni chiamata restituisce una propria istanza, quindi gli interceptor o i default aggiunti a un'istanza non influenzano le altre: conserva un riferimento all'istanza che hai configurato. Le callback di un'istanza sono quelle passate alla sua creazione; un'istanza conservata da prima del remount di un `AuthProvider` richiama ancora il `logout` del vecchio provider, quindi dopo un remount chiedi una nuova istanza a `createAxiosInstances`.
- **Sorgente del token**: il token viene letto da `localStorage` ad ogni richiesta (dentro il request interceptor), quindi i refresh del token si riflettono automaticamente senza ricreare l'istanza.
- **Errori di configurazione**: se `/config.json` non può essere recuperato o analizzato, o la config (recuperata o passata) non ha `axiosErrors`, la factory registra l'errore in console e restituisce `undefined`. Nei chiamanti, verifica il valore restituito prima di usarlo.
- **Rinnovo del token**: `onTokenRenewed` si limita a segnalare l'header; decidere se adottare il token spetta alla callback. `AuthProvider` passa la propria quando `renewTokenFromResponse` è `true` (vedi [AuthProvider](../contexts/AuthProvider.md)). Il backend deve esporre l'header tramite CORS (`Access-Control-Expose-Headers: Token`), altrimenti il browser lo nasconde e nulla viene rinnovato.
- **Origini fidate** (ADR 0012): quando `config.json` ha la chiave `trustedOrigins` (un array di origini, anche `[]`), le origini fidate sono l'origine di `baseUri` più quelle elencate. Il request interceptor imposta `Authorization` solo per un'origine fidata e lo rimuove altrimenti (la richiesta non viene bloccata), e `onTokenRenewed` riceve l'header `Token` solo di una risposta da un'origine fidata. L'origine di una richiesta è l'URL a cui axios la invia: un URL relativo conta come `baseURL`, uno assoluto o protocol-relative come se stesso, e un URL che non può essere analizzato come non fidato. Le origini vengono confrontate per schema, host e porta (`https://api.example.com:443/v2` e `https://api.example.com` sono la stessa origine). Una voce che non è un'origine valida viene ignorata con un solo `console.warn`; un valore che non è un array conta come `[]`, con un solo warning. Senza la chiave ogni origine è fidata, come prima: usa l'istanza solo verso backend di cui ti fidi, e un'istanza semplice (`axios.create()` dal re-export di `axios`) per gli URL di terze parti. Da 1.0.0 una chiave assente significa `[]`.
- **Testi degli errori**: `AuthProvider` passa la propria prop `getAxiosErrorMessage` come `getErrorMessage` a ogni istanza che crea, comprese le proprie richieste (vedi [AuthProvider](../contexts/AuthProvider.md)).
- **Tutti i parametri callback sono opzionali**: passa `undefined` per i gestori non necessari. L'interceptor usa l'optional chaining (`?.`) per tutte le callback.
- Senza `options.config`, la factory dipende da `/config.json` servito alla radice del server dev/prod. Nei test, mocka `fetch` o fornisci un file di config locale.
