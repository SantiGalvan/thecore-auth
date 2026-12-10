# Note di rilascio

## [0.0.221] — 2026-12-10

### Aggiunte
- **Testo dell'alert di sessione scaduta da codice.** La nuova prop opzionale di `AuthProvider`
  `getSessionExpiredMessage()` decide il testo dell'alert mostrato quando termina una sessione in
  scadenza, così le app host possono tradurlo e allinearlo al proprio testo per il 401. Stesse regole
  di `getAxiosErrorMessage`: una stringa viene mostrata così com'è, `undefined` mantiene
  `Sessione scaduta`, `null` o `''` nasconde l'alert (il logout avviene comunque). Senza la prop non
  cambia nulla.

### Dettagli
- [Testo dell'alert di sessione scaduta da codice](../changelog/2026-12-10-0.0.220-feature-session-expired-message.md)

## [0.0.220] — 2026-12-09

### ⚠️ Breaking
- **Il calendario delle festività non c'è più.** `useCalendar`, `CalendarExample` (e il suo spazio
  nella `Dashboard` predefinita) e la dipendenza `date-holidays` sono stati rimossi (ADR 0003):
  nessun progetto aziendale li usava, e ogni app host installava e includeva nel bundle ~675 kB per
  essi. Se usavi `useCalendar`, esegui `npm install date-holidays` e chiama direttamente la libreria
  (migrazione nella voce di changelog).

### Aggiunte
- **Rinnovo del token di sessione dalle risposte.** Con la nuova chiave di config
  `renewTokenFromResponse: true` (disattivata di default), ogni risposta riuscita che porta un nuovo
  token di sessione nell'header `Token` sostituisce quello corrente, e il logout per sessione in
  scadenza si sposta alla scadenza del nuovo token: la sessione dura finché l'utente continua a
  lavorare. Non si applica mai all'autologin. Il backend deve esporre l'header tramite CORS
  (`Access-Control-Expose-Headers: Token`). Vedi ADR 0005.
- **Testi degli errori axios da codice.** La nuova prop opzionale di `AuthProvider`
  `getAxiosErrorMessage(status, error)` decide il testo di ogni alert di errore axios, così le app
  host possono usare la propria i18n e i propri codici di errore del backend: una stringa viene
  mostrata così com'è, `undefined` mantiene il testo di `config.json`, `null` o `''` nasconde
  l'alert. Senza la prop non cambia nulla.
- `fetchAxiosConfig` accetta un quinto argomento opzionale `{ onTokenRenewed, getErrorMessage }`,
  così le istanze create senza `AuthProvider` ottengono entrambe le funzionalità; le chiamate con
  quattro argomenti restano invariate.

### Corretti
- **L'import CSS documentato funziona.** `import 'thecore-auth/dist/thecore-auth.css'` falliva in
  build perché l'`exports` di `package.json` elencava solo `"."`; ora il sottopercorso CSS è
  esportato.

### Dettagli
- [Rimozione del calendario delle festività](../changelog/2026-12-09-0.0.219-refactor-remove-holiday-calendar.md)
- [Rinnovo del token dalle risposte](../changelog/2026-12-09-0.0.219-feature-response-token-renewal.md)
- [Testi degli errori axios da codice](../changelog/2026-12-09-0.0.219-feature-axios-error-texts.md)
- [Export del sottopercorso CSS](../changelog/2026-12-09-0.0.219-fix-export-css-subpath.md)

## [0.0.219] — 2026-12-09

### Corretti
- **Le sessioni non scadono più subito dopo il login.** Al caricamento della pagina o al login, il
  timer di scadenza della sessione veniva armato con un ritardo stantio (spesso ~0 ms) e l'utente
  tornava alla pagina di login con "Sessione scaduta". Il timer ora usa la durata residua del token
  calcolata nella stessa esecuzione.
- **Un `401` dopo il rimontaggio di `AuthProvider` fa il logout del provider giusto.**
  `fetchAxiosConfig` teneva un'unica istanza axios legata alle callback del primo chiamante, quindi
  dopo un rimontaggio (ad es. un login OTP) un `401` eseguiva il `logout` del vecchio provider e
  quello montato restava autenticato. Ora `/config.json` viene caricato una sola volta e condiviso,
  e ogni chiamata ottiene la propria istanza legata alle proprie callback `onUnauthorized` /
  `onNotFound` / `onGenericError`. API pubblica invariata.
- **Bundle più leggero, nessun runtime JSX di sviluppo in produzione.** La build della libreria
  ora esternalizza ogni pacchetto di `dependencies` e `peerDependencies`, sottopercorsi inclusi
  (`react/jsx-runtime`, `react-icons/fa`, …), quindi `dist/` non ne contiene più copie proprie. Il
  template GitLab CI copiato da `setup-deploy` compila le app host con `NODE_ENV=production`.

### Interni
- Strumenti del processo di sviluppo, senza effetti sul pacchetto pubblicato: skill di Matt Pocock
  come plugin di Claude Code, tracciamento di sprint e rilasci su Odoo, subagent `odoo-tracker` e
  `translator`, hook pre-commit contro i segreti, `npm run changelog`, il flusso git a epic e un
  `npm run lint` pulito su `main`.

### Dettagli
- [Timer di sessione armato al montaggio](../changelog/2026-12-09-0.0.218-fix-session-timer-armed-on-mount.md)
- [Callback axios per chiamante](../changelog/2026-12-09-0.0.218-fix-axios-callbacks-per-caller.md)
- [Dipendenze della libreria esternalizzate](../changelog/2026-12-09-0.0.218-fix-externalize-bundle-deps.md)
- Voci di processo e strumenti: vedi la sezione `0.0.218` di [CHANGELOG.md](../../../CHANGELOG.md)

## [0.0.218] — 2026-08-06

### Aggiunte
- `useEnvironmentInfo` fa ora parte dell'API pubblica: un hook che legge segnali ambientali del
  browser/dispositivo (hardware, locale, connettività, preferenze media-query, stima dello storage)
  che non richiedono un prompt di permesso. Ogni campo letto può opzionalmente essere riflesso in
  console tramite la nuova chiave di config `environmentInfoLog`, che parte di default a `false` —
  e si comporta come `false` anche se manca del tutto da `config.json`. Vedi la
  [documentazione di useEnvironmentInfo](../hooks/useEnvironmentInfo.md).

### Corretti
- Corretta una race di logout per closure stantia nel listener `window` `load` di `AuthProvider`:
  su un hard reload, un login completato appena prima dell'evento `load` ritardato poteva essere
  silenziosamente annullato tornando allo stato disconnesso. `AuthProvider` ora legge il token da
  un ref sincronizzato ad ogni render invece che dal valore catturato quando il listener è stato
  registrato la prima volta.

### Dettagli
- [useEnvironmentInfo — creazione dell'hook](../changelog/2026-07-29-0.0.217-use-environment-info-hook.md)
- [useEnvironmentInfo — logging config-gated, export pubblico](../changelog/2026-08-06-0.0.217-use-environment-info-hook.md)
- [AuthProvider — fix della closure stantia](../changelog/2026-08-06-0.0.217-fix-auth-provider-stale-load-listener.md)
