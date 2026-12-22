# 14. Axios legge la config effettiva

Data: 2026-12-21

## Stato

Accettato. Completa l'ADR 0006 per le richieste autenticate.

## Contesto

L'ADR 0006 ha fatto della config effettiva (la config del dispositivo sovrapposta alla config inclusa
nel bundle) ciò che l'app host legge tramite `useConfig()`. `fetchAxiosConfig` continuava a scaricare
`/config.json` per conto suo, quindi le richieste autenticate ignoravano la config del dispositivo
(#436): un `baseUri` del dispositivo non spostava login, heartbeat o `createAxiosInstances` su un altro
backend, un `trustedOrigins` del dispositivo (ADR 0012) non limitava la destinazione della credenziale
e, con una config del dispositivo ma senza config nel bundle, l'istanza risultava `undefined` e il
login falliva. `fetchAxiosConfig` è API pubblica (ADR 0009) e può essere chiamata fuori da React, dove
non esiste alcuna config effettiva.

## Decisione

1. **Config passata esplicitamente.** `fetchAxiosConfig` accetta `options.config`, un oggetto config
   completo; legge da esso `baseUri`, `axiosErrors` e `trustedOrigins` e non scarica `/config.json`.
   Senza `options.config` scarica `/config.json` come prima.
2. **`AuthProvider` passa la config effettiva**, letta tramite una ref, così un `createAxiosInstances`
   conservato da un render precedente crea comunque istanze con la config corrente.
3. **Snapshot alla creazione.** Un'istanza mantiene la config con cui è stata creata; un successivo
   `saveDeviceConfig` o `clearDeviceConfig` riguarda solo le istanze create dopo di esso.
4. **Stesso contratto di errore.** Una config senza `axiosErrors` fallisce come un `/config.json`
   che ne è privo: `console.error` e un'istanza `undefined`.
5. **Config obbligatoria da 1.0.0.** *(Aggiunto il 2026-12-22, #474.)* Il fetch di `/config.json` viene
   rimosso alla 1.0.0. La firma non cambia: la config resta in `options.config`, quindi un chiamante che
   la passa oggi non deve fare nulla all'aggiornamento. Una chiamata senza config segue il contratto di
   errore del punto 4, con un errore che nomina la config mancante. Fino ad allora funziona come prima e
   registra un `console.warn` per ogni caricamento della pagina (ADR 0009 §3).

## Opzioni considerate

- **Store a livello di modulo** scritto da `ConfigProvider` e letto da `axiosInstance`: scartata;
  risolve anche i chiamanti diretti, ma è stato globale nascosto condiviso da due moduli, lo stesso
  accoppiamento che prima della 0.0.218 rompeva i provider rimontati, e rende più difficile isolare i
  test.
- **Config obbligatoria, nessun fetch**: scartata per ora; rompe le app host che chiamano
  `fetchAxiosConfig` con quattro argomenti, quindi richiede una major (ADR 0009). Il punto 5 la
  pianifica per la 1.0.0.
- **Lanciare un'eccezione quando la config manca**: scartata; è sicura quanto restituire `undefined`
  (nessuna istanza, nessuna credenziale inviata), ma sarebbe un secondo breaking change, nel modo in
  cui la funzione segnala gli errori.
- **Config come primo argomento alla 1.0.0**: scartata; ogni chiamante diretto dovrebbe cambiare il
  proprio codice il giorno dell'aggiornamento invece che prima.
- **Lettura live a ogni richiesta**: scartata; un'istanza potrebbe inviare la credenziale a un nuovo
  `baseUri` mentre la sua sessione è stata aperta su quello precedente.

## Conseguenze

- Ogni richiesta effettuata tramite `AuthProvider` segue la config del dispositivo, e una config del
  dispositivo da sola basta per effettuare il login.
- Un'app host che chiama direttamente `fetchAxiosConfig` segue la config del dispositivo solo se passa
  `{ config: useConfig() }`; altrimenti continua a leggere la config del bundle.
- Due modi di caricare la config coesistono finché la 1.0.0 non rimuove il fetch.
- Lo snapshot protegge solo le istanze che un'app host conserva. `AuthProvider` crea un'istanza nuova
  per ognuna delle sue richieste (login, heartbeat, lettura dell'utente), quindi dopo un
  `saveDeviceConfig` che cambia `baseUri` durante una sessione, l'heartbeat successivo invia il token
  di sessione al nuovo `baseUri`. L'ADR 0006 chiede già all'app host di richiedere il file prima del
  login, oppure di fare logout o reload dopo il salvataggio; legare la config alla sessione resta per
  una modifica successiva, se servirà.
