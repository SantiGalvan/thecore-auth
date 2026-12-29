# Note di rilascio

## [0.2.0] — 2026-12-29

Cambia un solo comportamento di default: una pagina privata aperta senza una sessione porta direttamente
alla pagina di login, senza avvisi. Nessuna modifica all'API pubblica, alle dipendenze di runtime o alle
peer dependencies.

**Da controllare in un'app host:**
- **Alzare la versione a mano**: impostare `"thecore-auth": "^0.2.0"` in `package.json`. Il range `^0.1.0`
  accetta solo le versioni 0.1.x. Non serve modificare il codice.
- **Se i tuoi test o manuali citano "Non sei autorizzato"** nel passaggio alla pagina di login, aggiornali.

### Modificati
- **L'avviso "Non sei autorizzato" non compare più.** `AuthPage` lo mostrava quando un utente senza una
  sessione apriva una pagina privata, per esempio da un preferito o da un link dopo il logout. L'utente
  arriva comunque alla pagina di login. L'avviso di sessione scaduta ("Sessione scaduta") e il testo di
  `axiosErrors.unauthorized` per un 401 non cambiano.
  ([dettagli](../changelog/2026-12-29-0.1.0-fix-remove-unauthorized-alert.md))

## [0.1.0] — 2026-12-28

Un nuovo aspetto per la pagina di login, su richiesta, e diverse correzioni alla pagina per tutti. Da
questa versione thecore-auth segue il semver: le nuove funzionalità escono come minor e le patch
correggono soltanto. Nessuna modifica alle dipendenze di runtime o alle peer dependencies.

**Da controllare in un'app host:**
- **Alzare la versione a mano, una sola volta**: impostare `"thecore-auth": "^0.1.0"` in
  `package.json`. Un range come `^0.0.242` non arriva mai alla 0.1.0. Da lì in poi il range accetta
  ogni correzione 0.1.x, mentre una nuova minor resta una tua scelta.
- **La schermata di caricamento ha un aspetto diverso**: con `PackageRoutes` ora mostra il logo della
  tua pagina di login al posto dello spinner, e lì le prop di caricamento che davano stile allo spinner
  vengono ignorate. Per mantenere un tuo loader, passalo come `defaultComponent` di `LoadingProvider`.
- **Se usi `SmartLogin`**, leggi
  [cosa è cambiato](../pages/SmartLogin.md#cosa-è-cambiato-nella-010): ora si comporta come `Login`.
- **Se dai stile alla card di login con classi tue**, guardala una volta su un telefono: la card ora
  cresce insieme al contenuto invece di tagliarlo.

### Aggiunti
- **Login accessibile** (`accessibleLogin: true` in `config.json`, disattivato di default): bordi dei
  campi più marcati, un placeholder più leggibile e controlli più grandi. Il pulsante mantiene i colori
  del brand.
- **Controllo per mostrare la password** (`passwordReveal`), solo con il login accessibile. Il default è
  `"never"`, nessun controllo; `"timed"` nasconde di nuovo la password dopo 10 secondi, `"toggle"`
  lascia la scelta all'utente. Lascialo disattivato sui terminali condivisi.
- **Opzioni grafiche di `Login`**: immagine o colore di sfondo, card piena o in vetro, posizione di card
  e logo, divisore e animazione di ingresso. Sulle rotte predefinite passale tramite `loginProps` di
  `PackageRoutes`.
- **`loaderProps` di `PackageRoutes`**: colori e testo della nuova schermata di caricamento.
- **`Input`** accetta le prop di autofill, maiuscole automatiche e ref.

### Modificati
- **La schermata di caricamento mostra di default il logo del login** sulle rotte del pacchetto.
- **I testi di caricamento sono in italiano** ("Caricamento...") a meno che tu non ne imposti di tuoi, e
  gli screen reader li annunciano.

### Corretti
- **Il form di login funziona accanto al pulsante per riprovare l'autologin**: dopo un autologin
  fallito, un tocco su un campo o sul pulsante di invio poteva avviare di nuovo l'autologin.
- **La card di login non taglia più il pulsante di invio** sugli schermi piccoli o con la tastiera
  aperta.
- **Compare un avviso quando il server non risponde a un login**, o risponde senza una sessione. Prima
  il form tornava senza alcun messaggio. Il testo si può cambiare con la nuova chiave opzionale
  `axiosErrors.networkError`.
- **Un login alla volta**: un secondo invio viene ignorato mentre un login è in corso. Dopo un login
  fallito il focus torna al form, e i gestori di password riconoscono i campi.
- **La pagina di login non riappare più per un istante** prima della landing page.
- **`Loader` resta visibile durante l'autologin**, si adatta ai telefoni e rispetta il movimento
  ridotto.

### Deprecati
Entrambi continuano a funzionare sulla linea 0.x ed escono alla 1.0.0:
- **`SmartLogin`**: usa `Login`, o `loginProps` di `PackageRoutes`. Scrive un solo avviso in console per
  ogni caricamento di pagina.
- **Le variabili CSS** `--height-card-form-landscape`, `--login-logo-landscape-width` e
  `--login-logo-landscape-max-width`: non hanno già più alcun effetto. Nessun avviso può rilevare un
  override nel tuo CSS.

### Previsto per la 1.0.0
- **Il login accessibile diventa l'unica pagina di login**, sempre attiva, e `accessibleLogin` esce da
  `config.json`. `passwordReveal` resta, con lo stesso default. Imposta `accessibleLogin: true` ora per
  provarlo.
- Le rimozioni qui sopra si aggiungono alle modifiche già annunciate. La sezione del README
  [Aggiornamento alla 1.0.0](../../../DOCUMENTATION_IT.md#aggiornamento-alla-100) elenca ognuna con
  cosa fare.

### Supporto
- **Solo l'ultima versione 0.x riceve correzioni.** Quando esce la 1.0.0, l'ultima versione 0.x avvia
  la maintenance line, ora chiamata 0.x invece di 0.0.x (vedi [`SECURITY.md`](../SECURITY.md)).

### Dettagli
- [Prossima versione 0.1.0, con semver sulla linea 0.x](../changelog/2026-12-28-0.0.242-docs-semver-from-0-1-0.md)
- [Impeccable per il team e un browser nel dev container](../changelog/2026-12-28-0.1.0-chore-impeccable-and-browser.md)
- [Deprecate le variabili CSS di login senza effetto](../changelog/2026-12-28-0.1.0-docs-deprecate-login-css-variables.md)
- [Decisioni sulla schermata di caricamento (glossario, ADR 0018)](../changelog/2026-12-28-0.1.0-docs-loading-screen-decisions.md)
- [Decisione di unire Smart login a Login (ADR 0018)](../changelog/2026-12-28-0.1.0-docs-unify-smart-login-decision.md)
- [Login accessibile opzionale (accessibleLogin)](../changelog/2026-12-28-0.1.0-feature-accessible-login.md)
- [La schermata di caricamento mostra di default il logo del login](../changelog/2026-12-28-0.1.0-feature-default-logo-loader.md)
- [Loader in italiano, annunciato e leggibile nel login accessibile](../changelog/2026-12-28-0.1.0-feature-loader-italian-accessible.md)
- [Opzioni grafiche di Login, anche dalle rotte predefinite (loginProps)](../changelog/2026-12-28-0.1.0-feature-login-visual-options.md)
- [Password nascosta per default, e una sola pagina di login dalla 1.0.0](../changelog/2026-12-28-0.1.0-feature-password-reveal-never-default.md)
- [Visualizzazione configurabile della password nel login accessibile (passwordReveal)](../changelog/2026-12-28-0.1.0-feature-password-reveal.md)
- [Colori del brand mantenuti nel login accessibile](../changelog/2026-12-28-0.1.0-fix-accessible-login-brand-button.md)
- [Testo bianco sul pulsante nel login accessibile](../changelog/2026-12-28-0.1.0-fix-accessible-login-colors.md)
- [Loader visibile durante l'autologin, annunciato, fermo con il movimento ridotto, adatto ai telefoni](../changelog/2026-12-28-0.1.0-fix-loader-autologin-visible.md)
- [La card di login non taglia più il form](../changelog/2026-12-28-0.1.0-fix-login-card-cut-off.md)
- [La pagina di login non riappare più per un istante prima della landing page](../changelog/2026-12-28-0.1.0-fix-login-flash-before-landing.md)
- [Form di login di nuovo utilizzabile accanto al pulsante per riprovare l'autologin](../changelog/2026-12-28-0.1.0-fix-login-form-covered-by-retry.md)
- [Un login alla volta, focus dopo un fallimento e indicazioni per l'autofill](../changelog/2026-12-28-0.1.0-fix-login-single-submit-focus.md)
- [Avviso quando un login non riceve risposta o non apre una sessione](../changelog/2026-12-28-0.1.0-fix-login-unanswered-alert.md)
- [SmartLogin diventa un adapter deprecato su Login](../changelog/2026-12-28-0.1.0-refactor-smart-login-adapter.md)

## [0.0.242] — 2026-12-23

La versione minima di `react-router-dom` che un'app host può usare sale alla 7.18.5: nessuna modifica
al codice né alle dipendenze di runtime che distribuiamo. La maggior parte delle app host si aggiorna
con una normale installazione e senza modifiche al codice.

**Da controllare in un'app host:** se il suo `package.json` fissa un `react-router-dom` precedente
alla 7.18.5, l'installazione fallisce con un errore ERESOLVE. Rimuovere `react-router-dom` da quel
`package.json` e importare il router da `thecore-auth`. In tutti gli altri casi npm aggiorna il
router da solo.

### Sicurezza
- **Range della peer `react-router-dom` da `^7.1.3` a `^7.18.5`**: è la 7.x più bassa senza advisory
  di sicurezza noti. Il vecchio range permetteva a un'app host di eseguire versioni con advisory noti,
  tra cui un open redirect in `<Link>` e `useNavigate` e un denial of service da regex lenta nel
  route matching.
- **Le versioni minime vengono controllate ogni notte**: il controllo notturno ora esegue l'audit
  anche di `react`, `react-dom` e `react-router-dom` alla versione più bassa che un'app host può
  usare, così un nuovo advisory su di esse viene notato anche quando le versioni più recenti non sono
  interessate.

### Dettagli
- [Alzare il floor della peer react-router-dom a ^7.18.5](../changelog/2026-12-23-0.0.241-chore-router-peer-floor.md)
- [Audit notturno dei floor delle dipendenze condivise](../changelog/2026-12-23-0.0.241-feature-nightly-floor-audit.md)

## [0.0.241] — 2026-12-22

Solo documentazione: nessuna modifica al codice, all'API pubblica, alle dipendenze di runtime o alle
peer dependencies. Le app host si aggiornano con una normale installazione e senza modifiche al
codice.

### Aggiunti
- **Metriche di qualità nel README**: coverage dei test, numero di test, dimensione minificata e
  provenance npm, in inglese, italiano e spagnolo. La tabella indica la versione su cui è stata
  misurata e viene misurata di nuovo a ogni release.

### Modificati
- **Le cifre vengono controllate prima che una versione arrivi su npm**: i test e la coverage nel
  README vengono confrontati con le evidenze nella GitHub Release prima che il maintainer approvi la
  versione.

### Dettagli
- [Metriche di qualità nel README, aggiornate a ogni version bump](../changelog/2026-12-22-0.0.240-feature-readme-quality-metrics.md)
- [Registrare che npm invia un'email al maintainer per una staged version](../changelog/2026-12-22-0.0.240-docs-adr-0017-staged-email.md)

## [0.0.240] — 2026-12-22

Cambia solo il modo in cui il pacchetto arriva su npm: nessuna modifica al codice, all'API pubblica,
alle dipendenze di runtime o alle peer dependencies. Le app host si aggiornano con una normale
installazione e senza modifiche al codice.

### Modificati
- **Ogni versione attende l'approvazione del maintainer**: il workflow di publish carica la versione
  su npm, dove nessuno può installarla finché il maintainer non la approva con la 2FA. La GitHub
  Release diventa pubblica solo dopo l'approvazione, quando npm serve lo stesso pacchetto che è stato
  caricato.

### Sicurezza
- **Nessun token npm**: npm riconosce il workflow di publish dalla sua identità GitHub (trusted
  publishing), quindi non esiste un segreto che si possa rubare per pubblicare una versione. Un
  account GitHub rubato, da solo, non può raggiungere le app host.
- **Il codice delle dipendenze di sviluppo gira separato** dal job che può caricare su npm. Il
  pacchetto mantiene la sua provenance: `npm audit signatures` la verifica come prima.

### Dettagli
- [Pubblicazione su npm con trusted publishing e staged publishing](../changelog/2026-12-22-0.0.239-feature-npm-trusted-publishing.md)

## [0.0.239] — 2026-12-22

Solo controlli supply-chain e release evidence: nessuna modifica al codice, all'API pubblica, alle
dipendenze di runtime o alle peer dependencies. Le app host si aggiornano con una normale
installazione e senza modifiche al codice.

### Aggiunti
- **Due file in più su ogni GitHub Release**: il report di audit, con gli advisory trovati e gli
  statement VEX applicati, e il report delle licenze, con la licenza e il verdetto di ogni dipendenza
  runtime. Entrambi sono in JSON, e ora una Release porta con sé sette file. Le Release precedenti
  restano come sono.
- **Un controllo notturno su ciò che le app host installano oggi**: oltre al nostro lockfile, il
  controllo ora giudica le versioni che npm risolve dai nostri range, così un advisory o un cambio di
  licenza al loro interno viene notato anche quando il nostro lockfile non è interessato. I file di
  ogni notte sono conservati per 90 giorni.

### Modificati
- **Le evidenze arrivano prima del pacchetto**: la GitHub Release viene preparata come draft con
  tutti i suoi file, poi la versione viene pubblicata su npm, poi la Release diventa pubblica.

### Sicurezza
- **Ogni GitHub Action è fissata allo SHA completo di un commit**, così un tag spostato non può
  eseguire altro codice nel workflow che pubblica il pacchetto, che ora installa esattamente il
  lockfile (`npm ci`).
- **La procedura di gestione delle vulnerabilità indica il contatto CRA**, per ruolo: per una
  vulnerabilità sfruttata attivamente o un incidente grave, il maintainer gli inoltra la segnalazione
  entro 24 ore dal momento in cui ne viene a conoscenza. Vedi
  [Gestione delle vulnerabilità](../security/vulnerability-handling.md).

### Dettagli
- [Report di audit e licenze allegati a ogni Release](../changelog/2026-12-22-0.0.239-feature-supply-chain-json-reports.md)
- [Release in draft prima di npm publish, con riesecuzioni sicure](../changelog/2026-12-22-0.0.239-feature-draft-first-publish.md)
- [Nightly evidence conservata 90 giorni e issue supply-chain assegnata](../changelog/2026-12-22-0.0.239-feature-nightly-evidence.md)
- [Controllo notturno sulla fresh resolution](../changelog/2026-12-22-0.0.239-feature-nightly-fresh-resolution.md)
- [Action fissate tramite SHA del commit e publish con npm ci](../changelog/2026-12-22-0.0.239-chore-pin-actions-npm-ci.md)
- [Indicare il contatto CRA nella procedura di gestione delle vulnerabilità](../changelog/2026-12-22-0.0.239-docs-cra-contact-procedure.md)

## [0.0.238] — 2026-12-22

Due nuovi componenti generici e le ultime deprecazioni annunciate prima della 1.0.0. Nessuna modifica
alle dipendenze di runtime o alle peer dependencies: le app host si aggiornano con una normale
installazione e senza modifiche al codice. Tutto ciò che qui è deprecato continua a funzionare sulla
linea 0.0.x e, quando viene usato, scrive un solo avviso in console per ogni caricamento di pagina;
sulla linea 0.0.x le aggiunte escono come patch (l'ADR 0009 applica il semver dalla 1.0.0).

### Aggiunti
- **`AppHeader`**: un header con un logo, un titolo di pagina e i pulsanti di logout e di ritorno
  indietro, tutti guidati dalle prop. Per default non disegna alcun logo e non mostra mai il pulsante
  di logout in una sessione con backend token.
- **`RangeCard`**: una card con uno slider e un pulsante di salvataggio.
- **Testi di `ConfigFileReaderAllBrowser` come prop** (`title`, `iosHint`, `buttonLabel`), così
  un'app host può mostrarli nella propria lingua. Senza di esse i testi sono gli stessi di prima.

### Deprecati
Tutti questi escono dal pacchetto alla 1.0.0 (ADR 0014, ADR 0016):
- **`Header`** e la chiave di config **`showHeaderButton`**: usa `AppHeader`. La chiave emette
  l'avviso quando è presente, qualunque sia il suo valore.
- **`CardInputRange`**: usa `RangeCard`.
- **`ConfigFileReader`**: usa `ConfigFileReaderAllBrowser`.
- **`CardInputTag`** e **`InputGroup`**: nessun sostituto in thecore-auth, copiali nella tua app.
- **Le variabili CSS** `--color-spot-rfid-input-border`, `--shadow-spot-rfid-input` e
  `--shadow-spot-rfid-error`: escono insieme a `InputGroup`. Nessun avviso può rilevare un override
  nel tuo CSS.
- **`fetchAxiosConfig` senza la config**: passa `{ config: useConfig() }` come quinto argomento.
  Dalla 1.0.0 non legge più `/config.json`, e una chiamata senza la config registra un errore e
  restituisce `undefined`. Le app host che usano `createAxiosInstances` non devono fare nulla.

### Previsto per la 1.0.0
- Le rimozioni qui sopra si aggiungono alle modifiche già annunciate (`tokenLog`, `trustedOrigins`,
  `sileo` e `ua-parser-js`). La sezione del README
  [Aggiornamento alla 1.0.0](../../../DOCUMENTATION_IT.md#aggiornamento-alla-100) elenca ognuna con
  cosa fare; ogni passo si può compiere già oggi.

### Sviluppo
- `@testing-library/jest-dom` 8, `globals` 17, `vite` 8.4.4 e `react-router-dom` 7.18.8, tutte solo
  di sviluppo.

### Dettagli
- [AppHeader nel core; Header e showHeaderButton deprecati](../changelog/2026-12-21-0.0.238-feature-app-header.md)
- [RangeCard nel core; CardInputRange deprecato](../changelog/2026-12-21-0.0.238-feature-range-card.md)
- [Testi di ConfigFileReaderAllBrowser come prop; ConfigFileReader deprecato](../changelog/2026-12-21-0.0.238-feature-config-file-reader-texts.md)
- [CardInputTag, InputGroup e le variabili CSS SPOT RFID deprecati](../changelog/2026-12-21-0.0.238-feature-deprecate-spot-rfid-inputs.md)
- [Componenti del core spostati fuori dalle cartelle di prodotto](../changelog/2026-12-21-0.0.238-refactor-move-core-components-out-of-product-folders.md)
- [fetchAxiosConfig avvisa che la 1.0.0 richiede la config](../changelog/2026-12-22-0.0.237-feature-announce-axios-config-required.md)
- [jest-dom 8 e globals 17](../changelog/2026-12-22-0.0.237-chore-bump-jest-dom-8-globals-17.md)
- [Aggiornamento del gruppo dev](../changelog/2026-12-22-0.0.237-dependabot-npm_and_yarn-dev-96f8ead705.md)

## [0.0.237] — 2026-12-21

Solo documentazione: nessuna modifica al codice, alle dipendenze di runtime o alle peer dependencies.
Le app host si aggiornano con una normale installazione e senza modifiche al codice. Il README ora
dice in un unico punto cosa chiederà loro la 1.0.0, così possono prepararsi sulla linea 0.0.x.

### Previsto per la 1.0.0
- **`sileo` e `ua-parser-js` diventano peer dependencies opzionali** (ADR 0013): npm non le
  installerà più insieme a thecore-auth. Un'app host che usa i toast (`sileoToastEnabled: true`, o
  `useToast`) aggiunge `sileo` al proprio `package.json`; una che usa `useDevice`, o i toast senza
  `customDeviceType`, aggiunge `ua-parser-js`. Aggiungerle oggi non fa alcun danno.
- Le altre modifiche della 1.0.0 sono state annunciate nella 0.0.231 e restano invariate: la chiave `tokenLog`
  viene rimossa, e un `trustedOrigins` assente equivale a `[]`. `backendToken` e l'autologin non
  cambiano nella 1.0.0.
- Ogni modifica, con cosa fare, è nella nuova sezione del README
  [Aggiornamento alla 1.0.0](../../../DOCUMENTATION_IT.md#aggiornamento-alla-100).

### Documentazione
- **Nuova sezione "Aggiornamento alla 1.0.0"** nel README e nelle sue traduzioni italiana e
  spagnola, inclusa la linea di manutenzione 0.0.x per le app host che non possono aggiornare.

### Dettagli
- [Annuncio delle modifiche per le app host previste per la 1.0.0](../changelog/2026-12-21-0.0.236-docs-announce-1-0-0-changes.md)

## [0.0.236] — 2026-12-21

Nessuna modifica alle dipendenze di runtime o alle peer dependencies: le app host si aggiornano con
una normale installazione e senza modifiche al codice. L'API pubblica guadagna solo un'impostazione
opzionale di `fetchAxiosConfig`; sulla linea 0.0.x le aggiunte escono come patch (l'ADR 0009 applica
il semver dalla 1.0.0). Le app host che fanno il deploy con `setup-deploy` devono rieseguire
`npx setup-deploy` per ottenere il nuovo template di deploy, e devono committare il proprio
`package-lock.json` (vedi sotto).

### Aggiunti
- **`fetchAxiosConfig` può usare la config effettiva.** Passa `{ config: useConfig() }` nel quinto
  argomento e anche un'istanza creata direttamente segue la config del dispositivo. Senza, non cambia
  nulla: legge il `/config.json` incluso nel bundle come prima.

### Modificati
- **Sessione sincronizzata tra le schede.** Un logout, una scadenza, un 401 o un rinnovo in una
  scheda ora raggiunge le altre schede dello stesso browser: una scheda non continua più a mostrare
  una pagina privata dopo che l'utente è uscito altrove. Una sessione terminata in un'altra scheda
  disconnette questa scheda senza avviso; in un'installazione con autologin l'autologin riparte.
  Nessun nuovo export, prop o chiave di config.
- **Template di deploy su Node 26 con `npm ci`.** Il template GitLab CI di `setup-deploy` ora compila
  l'app host in un job `bundle` su `node:26-alpine` (la variabile `NODE_IMAGE`) con `npm ci`, invece
  della versione di Node che Alpine includeva per caso e di un `npm install` da zero. Il job `build`
  si limita a mettere `dist/` in un'immagine `nginx:1.30-alpine`; il job `deploy` funziona come
  prima. Il template non cancella più `package-lock.json`, quindi l'app host deve committarlo.
  Riesegui `npx setup-deploy` per aggiornare `.gitlab-ci.yml` e `installations/Dockerfile`.

### Corretti
- **Config del dispositivo nelle richieste autenticate.** Login, heartbeat e le istanze di
  `createAxiosInstances` ora usano la config effettiva: una config del dispositivo che imposta
  `baseUri`, `axiosErrors` o `trustedOrigins` si applica a loro, e una config del dispositivo da sola
  basta per fare il login.
- **Le sessioni del fallback di login con credenziali vengono rinnovate.** In un'installazione con
  autologin, una sessione aperta tramite il fallback di login con credenziali non veniva mai
  rinnovata dalle risposte; ora si comporta come in un'installazione senza autologin.
- **Una sola sessione salvata per ogni componente.** Un componente montato ora vede un rinnovo, un
  logout o un 401 gestiti altrove, e un token salvato illeggibile non fa più lanciare un'eccezione a
  ogni richiesta.
- **Chiavi di config riservate.** Un `config.json` incluso nel bundle non può più spacciarsi per un
  valore calcolato dal pacchetto (come `sessionKey`), come già avveniva per la config del dispositivo
  (ADR 0006).
- **Timer dell'avviso annullato allo smontaggio.** Il timer del banner da 50 ms di `AlertProvider`
  ora viene annullato quando il provider si smonta, così un test di un'app host che solleva un avviso
  per ultimo non fallisce più con `window is not defined` su Node 24 e successivi. Le app host
  possono eliminare il loro workaround di attendere il ritardo dell'avviso alla fine di ogni file di
  test.

### Sviluppo
- **Toolchain su Node 26.** Il dev container e i workflow CI sono passati a Node 26, l'attuale Active
  LTS; la toolchain segue l'Active LTS di Node ed è rivista ogni ottobre (ADR 0015). Il pacchetto
  continua a non dichiarare `engines`.

### Dettagli
- [Axios usa la config effettiva](../changelog/2026-12-21-0.0.235-fix-axios-effective-config.md)
- [Classificazione del token di sessione](../changelog/2026-12-21-0.0.235-refactor-session-token-classification.md)
- [Store della sessione salvata](../changelog/2026-12-21-0.0.235-refactor-stored-session-store.md)
- [Overlay della config del dispositivo](../changelog/2026-12-21-0.0.235-refactor-device-config-overlay.md)
- [Sincronizzazione della sessione tra le schede](../changelog/2026-12-21-0.0.235-feature-cross-tab-session-sync.md)
- [Timer del banner di avviso](../changelog/2026-12-21-0.0.235-fix-alert-cancel-banner-timer.md)
- [Toolchain su Node 26](../changelog/2026-12-21-0.0.235-chore-toolchain-node-26.md)
- [Template di deploy su Node 26](../changelog/2026-12-21-0.0.235-fix-deploy-template-node-26.md)

## [0.0.235] — 2026-12-21

Nessuna modifica all'API pubblica, alle dipendenze di runtime o alle peer dependencies: le app host
si aggiornano con una normale installazione e senza modifiche al codice. Le app host con la
configurazione consigliata scaricano circa 140 kB di JavaScript in meno all'avvio.

### Modificati
- **Libreria dei toast e rilevamento del dispositivo caricati on demand.** `sileo` (con `motion`) e
  `ua-parser-js` stavano nel JavaScript iniziale di ogni app host, anche con i toast disattivati. Ora
  vengono caricati in un chunk a parte: all'avvio quando `sileoToastEnabled` è attivo, altrimenti alla
  prima chiamata di `useToast` o al primo toast mobile. Gli avvisi mantengono il loro ordine mentre il
  chunk si carica. Se il caricamento fallisce, gli avvisi ripiegano sul banner, quindi nessuno va
  perso (sessione scaduta ed errori axios inclusi). `useToast` e `useDevice` mantengono il
  comportamento documentato. Le app host hanno bisogno di un bundler che divida gli import dinamici
  (Vite, webpack); le PWA mettono in precache il chunk aggiuntivo, cosa che `vite-plugin-pwa` fa per
  impostazione predefinita. Vedi ADR 0013.
- **Asset SVG più leggeri.** Il logo predefinito e la favicon predefinita ora condividono una sola
  copia dell'icona MyWarehouse, e lo sfondo del login è inserito nel CSS senza base64. Le icone hanno
  lo stesso aspetto.

### Corretti
- **Workflow di publish.** Un push su `main` che modificava `package.json` senza un version bump
  terminava in rosso nel tentativo di creare una GitHub Release già esistente: ora salta quel passo.
  Una Release rimasta con evidenze di rilascio parziali (ad esempio dopo un upload fallito) ora fa
  fallire il workflow invece di terminare in verde.

### Sviluppo
- **Budget di dimensione in CI.** Ogni PR verso `main` fallisce quando il chunk iniziale della
  configurazione consigliata o il CSS superano il budget in `size-budget.json`, così una dipendenza
  non può rientrare nel chunk iniziale senza essere notata.
- **Lint a zero warning.** Gli hook dei sette contesti sono passati in file propri, con gli stessi
  nomi esportati dal pacchetto, e `npm run lint` ora fallisce a qualsiasi warning.
- **Test più veloci e indipendenti dall'ordine.** I test jsdom creano jsdom una volta per worker
  invece che una volta per file, e due file di test non dipendono più dall'ordine dei loro test.
- **Ordine del version bump.** La guida per gli agenti mette le note di rilascio, le traduzioni e il
  numero di versione su `main` prima del commit di versione.

### Dettagli
- [Libreria dei toast on demand](../changelog/2026-12-17-0.0.235-feature-toast-library-on-demand.md)
- [Avvisi e rilevamento del dispositivo on demand](../changelog/2026-12-17-0.0.235-feature-alert-device-on-demand.md)
- [Asset SVG ottimizzati](../changelog/2026-12-17-0.0.235-feature-optimize-svg-assets.md)
- [Controllo del budget di dimensione](../changelog/2026-12-17-0.0.235-chore-size-budget-check.md)
- [Il publish salta una Release esistente](../changelog/2026-12-21-0.0.234-fix-publish-skip-existing-release.md)
- [Il publish fallisce con evidenze di rilascio parziali](../changelog/2026-12-21-0.0.234-fix-publish-partial-release-evidence.md)
- [Lint a zero warning](../changelog/2026-12-17-0.0.234-refactor-lint-warnings-zero.md)
- [Pool di test vmForks](../changelog/2026-12-17-0.0.234-chore-test-pool-vmforks.md)
- [Indipendenza dall'ordine dei test](../changelog/2026-12-17-0.0.234-fix-test-order-independence.md)
- [Ordine del version bump](../changelog/2026-12-17-0.0.234-docs-version-bump-order.md)

## [0.0.234] — 2026-12-17

Nessuna modifica all'API pubblica, alle dipendenze di runtime o alle peer dependencies: le app host
si aggiornano con una normale installazione e senza modifiche al codice. Il codice distribuito nel
pacchetto è lo stesso della 0.0.233. Questa release aggiorna solo la guida per gli agenti.

### Documentazione
- **Tech stack nella guida per gli agenti.** `AGENTS.md` §3 ora elenca le major attuali (Vite 8,
  ESLint 10, Node 24, Vitest 5, jsdom 31), con `package.json` come fonte di verità per le versioni
  esatte. Separa inoltre le peer dependencies delle app host (React 19, React Router 7) dagli
  strumenti di build e sviluppo: Vite è una dipendenza di sviluppo e non raggiunge mai l'app host.
  Le traduzioni italiana e spagnola di `AGENTS.md` sono sincronizzate.

### Dettagli
- [Aggiornamento del tech stack di AGENTS.md](../changelog/2026-12-17-0.0.233-docs-agents-tech-stack-refresh.md)

## [0.0.233] — 2026-12-17

Nessuna modifica all'API pubblica, alle dipendenze di runtime o alle peer dependencies: le app host
si aggiornano con una normale installazione e senza modifiche al codice. Il codice distribuito nel
pacchetto è lo stesso della 0.0.232. Questa release porta la toolchain di sviluppo alle sue major
attuali.

### Modificati
- **Node 24 per sviluppo, CI e publish.** Il devcontainer e i quattro workflow GitHub girano su
  Node 24 (LTS attiva fino ad aprile 2028), che include npm 11. `package.json` non dichiara
  `engines`: le app host su Node 22 continuano a installare il pacchetto senza avvisi.
- **Toolchain di test e lint.** jsdom 31, vitest e `@vitest/coverage-v8` 5, eslint e
  `@eslint/js` 10. `eslint-plugin-react` viene rimosso: non supporta eslint 10, e eslint 10
  traccia già i riferimenti JSX per gli import inutilizzati e i componenti non definiti. Solo
  dipendenze di sviluppo; la coverage resta al 100% con le stesse soglie.

### Corretti
- **SBOM di runtime con npm 11.** npm 11 non scrive più il percorso del pacchetto nel suo SBOM,
  quindi l'SBOM di runtime risultava vuoto e il licence check passava su zero pacchetti. Ora l'SBOM
  associa i pacchetti per nome e versione, e fallisce se una dipendenza di runtime del lockfile
  manca al suo interno.

### Documentazione
- **Threat model.** Il gap della console di `Dashboard` è indicato come corretto: #386 è stato
  corretto nella 0.0.231, e `Dashboard` si può usare in produzione.

### Dettagli
- [Toolchain Node 24](../changelog/2026-12-16-0.0.233-chore-node-24-toolchain.md)
- [SBOM di runtime con npm 11](../changelog/2026-12-17-0.0.233-fix-runtime-sbom-npm11.md)
- [jsdom 31](../changelog/2026-12-17-0.0.233-chore-jsdom-31.md)
- [vitest 5](../changelog/2026-12-17-0.0.233-chore-vitest-5.md)
- [eslint 10](../changelog/2026-12-17-0.0.233-chore-eslint-10.md)
- [Threat model: gap di Dashboard chiuso](../changelog/2026-12-17-0.0.232-docs-threat-model-dashboard-gap-closed.md)

## [0.0.232] — 2026-12-16

Nessuna modifica all'API pubblica, alle dipendenze di runtime o alle peer dependencies: le app host
si aggiornano con una normale installazione e senza modifiche al codice. Il codice distribuito nel
pacchetto è lo stesso della 0.0.231.

### Sicurezza
- **Toolchain di test.** `vitest` e `@vitest/coverage-v8` passano alla 4.1.12, che corregge due
  advisory di gravità moderata in `@vitest/mocker` (alert Dependabot #115 e #132);
  `@testing-library/user-event` passa alla 14.6.15. Solo dipendenze di sviluppo.

### CI
- **Licence check con una data di scadenza impossibile.** Un'eccezione della licence policy il cui
  `expires` ha la forma di una data ma non esiste (es. `2999-13-45`) ora viene respinta con un
  messaggio chiaro e codice di uscita 2, invece di mandare in crash lo script.

### Dettagli
- [vitest 4.1.12 e user-event 14.6.15](../changelog/2026-12-15-0.0.232-dependabot-npm_and_yarn-dev-e62a6a9934.md)
- [Licence check con data di scadenza non valida](../changelog/2026-12-16-0.0.232-fix-licence-check-invalid-expiry-date.md)

## [0.0.231] — 2026-12-15

Prima fase del percorso verso la 1.0.0 e il Cyber Resilience Act dell'UE (CRA readiness). Nessuna
breaking change: le app host si aggiornano con una normale installazione e senza modifiche al
codice. Una dipendenza di runtime cambia versione major (`jwt-decode` 3 → 4), con lo stesso
comportamento per le app host.

### Aggiunti
- **Origini fidate per l'istanza axios autenticata (opt-in).** Una nuova chiave `trustedOrigins` in
  `config.json` elenca le origini che possono ricevere il token di sessione. Quando la chiave è
  presente, l'header `Authorization` viene rimosso da ogni richiesta verso qualsiasi altra origine
  (la chiamata parte comunque, senza autenticazione) e un token rinnovato è accettato solo da
  un'origine fidata. Quando la chiave è assente non cambia nulla. Diventa il comportamento di
  default alla 1.0.0: vedi il README.
- **Security policy.** Nuovo `SECURITY.md` (EN, IT, ES) con le modalità di segnalazione di una
  vulnerabilità, i tempi di risposta e il periodo di supporto, più una procedura scritta di gestione
  delle vulnerabilità, incluso il percorso di notifica dell'Art. 14 del CRA.
- **Threat model e sezione Security del README.** I rischi che thecore-auth accetta per ora, quelli
  che mitiga e cosa chiede ciascuno alle app host; un avviso esplicito che `backendToken` è
  pubblico.
- **File VEX su ogni Release.** La GitHub Release ora contiene anche
  `thecore-auth-X.Y.Z.vex.cdx.json`, il quinto file di evidenza di rilascio.

### Modificati
- **Il token di sessione non viene mai scritto nella console.** Né il token di sessione né il
  backend token vengono più stampati, qualunque cosa dicano `tokenLog` e `isDebug`, e le richieste
  fallite (login, heartbeat, autologin, l'elenco utenti di `Dashboard`) non loggano più l'intero
  errore axios, che conteneva l'header `Authorization`.
- **`jwt-decode` 4.** Scadenza della sessione, logout, alert di token non valido e rinnovo si
  comportano come prima. `jwt-decode` 4 richiede Node 18 o successivo nella build dell'app host.

### Deprecati
- **`tokenLog`.** Viene ancora caricato ma non ha alcun effetto e logga un warning per ogni
  caricamento di pagina. Viene rimosso nella 1.0.0: eliminarlo da `config.json`.

### CI
- **Audit di runtime a ogni severità.** La pubblicazione si ferma davanti a qualsiasi advisory di
  runtime, anche low e moderate, a meno che il file VEX revisionato spieghi perché non si applica,
  con una data di scadenza.
- **`main` protetto.** Un ruleset GitHub versionato richiede una pull request e un check `test`
  verde; solo il version bump dell'admin lo aggira.

### Interni
- **Script di bump minor e major.** `npm run increment-version:minor` e
  `npm run increment-version:major` (il major chiede conferma) si affiancano allo script patch.

### Dettagli
- [Origini fidate](../changelog/2026-12-15-0.0.231-feature-trusted-origins.md)
- [Non loggare mai il token di sessione](../changelog/2026-12-15-0.0.231-fix-never-log-session-token.md)
- [Token nella console della Dashboard](../changelog/2026-12-15-0.0.231-fix-dashboard-console-token.md)
- [jwt-decode 4](../changelog/2026-12-15-0.0.231-chore-jwt-decode-4.md)
- [Audit a ogni severità e VEX](../changelog/2026-12-15-0.0.231-feature-audit-every-severity-vex.md)
- [Script di bump minor e major](../changelog/2026-12-15-0.0.231-feature-minor-major-bump-scripts.md)
- [Ruleset di main](../changelog/2026-12-15-0.0.231-chore-main-ruleset.md)
- [Security policy](../changelog/2026-12-15-0.0.231-docs-security-policy.md)
- [Threat model](../changelog/2026-12-15-0.0.231-docs-threat-model.md)

## [0.0.230] — 2026-12-14

Nessuna modifica alla public API, alle dipendenze di runtime o alle peer dependency: le app host
si aggiornano con una normale installazione e senza modifiche al codice. Il codice distribuito nel
pacchetto è lo stesso della 0.0.229.

### Aggiunti
- **Evidenze di rilascio su ogni versione pubblicata.** La GitHub Release `vX.Y.Z` ora contiene
  quattro file: l'SBOM di runtime `thecore-auth-X.Y.Z.cdx.json`, il suo checksum `.sha256`, il
  report dei test JUnit e il riepilogo della coverage dell'esecuzione di publish. Per verificare un
  SBOM scaricato: `sha256sum -c thecore-auth-X.Y.Z.cdx.json.sha256`. Vedi la nuova sezione "Release
  evidence" del README.

### CI
- **Esecuzione di publish più rigorosa.** Prima di `npm publish` il workflow verifica l'SBOM, esegue
  l'audit delle dipendenze di runtime, controlla le loro licenze ed esegue lint e test con le soglie
  di coverage al 100%, gli stessi controlli che ogni pull request deve superare. Un controllo rosso
  interrompe l'esecuzione e nulla arriva su npm. Se lo step Release fallisce dopo il publish,
  rieseguire il workflow salta `npm publish` e costruisce soltanto la Release.
- **Evidenze sulle pull request.** Ogni pull request verso `main` ottiene un artifact con il report
  dei test, un job summary con numero di test e coverage e un SBOM di runtime verificato, così un
  SBOM difettoso emerge prima del rilascio invece che durante il publish.

### Interni
- **Suite di test più affidabile sotto carico.** I test di integrazione che montano l'intero albero
  dei provider e i test degli script che eseguono npm o caricano ESLint hanno un budget di timeout
  di 20 s (gli unit test mantengono i 5 s di default); i test dell'albero dei provider fanno un
  warm-up una sola volta prima di partire. Il test del pulsante di chiusura di Alert non è più in
  race con il timeout di chiusura dell'alert stesso.

### Dettagli
- [Evidenze di rilascio sulle pull request](../changelog/2026-12-14-0.0.230-feature-pr-release-evidence.md)
- [Evidenze di rilascio sulle versioni pubblicate](../changelog/2026-12-14-0.0.230-feature-publish-release-evidence.md)
- [Timeout dei test dell'albero dei provider](../changelog/2026-12-14-0.0.230-fix-provider-tree-test-timeouts.md)
- [Test del pulsante di chiusura di Alert](../changelog/2026-12-14-0.0.230-fix-alert-close-test-fake-timers.md)
- [Timeout dei test degli script](../changelog/2026-12-14-0.0.230-fix-script-test-timeouts.md)

## [0.0.229] — 2026-12-14

Nessuna modifica alla public API, alle dipendenze di runtime o alle peer dependency: le app host
si aggiornano con una normale installazione e senza modifiche al codice.

### Modificati
- **`useViewportHeight` restituisce l'altezza reale fin dal primo render.** Con
  `{ getValues: true }`, il primo render restituisce già `height` e `vh` misurati; prima
  restituiva `{ height: 0, vh: 0 }` finché non girava il primo effect. Un'app host che mostrava un
  segnaposto mentre `height` era `0` non vede più quel frame. La variabile CSS `--vh` si comporta
  come prima.
- **Meno render in `Modal`, `Loader` e `SwitchRadio`.** Aggiornano il loro stato interno durante il
  render invece che in un effect: la modale e l'overlay del loader compaiono un render prima, con
  le stesse animazioni, la stessa gestione del focus e le stesse tempistiche.
- **`useEnvironmentInfo` ignora una stima dello storage che arriva dopo l'unmount**, quindi non
  avviene alcun aggiornamento di stato né alcun log su un componente smontato.

### Interni
- Le regole lint del React Compiler di `eslint-plugin-react-hooks` 7 sono di nuovo errori: `src/` è
  allineato ad esse. Il flusso di autenticazione (autologin, fallback, timer di sessione) non cambia.

### Dettagli
- [Allineamento di src/ alle regole lint del React Compiler](../changelog/2026-12-14-0.0.228-refactor-react-compiler-lint-rules.md)

## [0.0.228] — 2026-12-14

Nessuna modifica alla public API, alle dipendenze di runtime o alle peer dependency: le app host
si aggiornano con una normale installazione e senza modifiche al codice.

### Modificati
- **Il pacchetto viene compilato con Vite 8.** I bundle ora sono prodotti da Rolldown, il nuovo
  bundler di Vite. Gli export, le dipendenze esterne (externals) e il target del browser sono gli
  stessi della 0.0.227: il target è fissato al default di Vite 6, quindi le app su WebView più
  vecchie (terminali RFID) continuano a funzionare. Il CSS mantiene tutti i prefissi vendor che
  aveva e ne ottiene alcuni in più (`-webkit-appearance`, `-moz-appearance`, pulsante di upload
  file), quindi `thecore-auth.css` passa da circa 70 kB a 78 kB.
- **Aggiornamenti della toolchain per lo sviluppo della libreria.** Aggiornamenti settimanali di
  Dependabot (Tailwind 4.3.5, vitest 4.1.11 e gli altri strumenti di sviluppo) e gli aggiornamenti
  major: vite-plugin-svgr 5, eslint-plugin-react-hooks 7 (regole del React Compiler come warning),
  GitHub Actions checkout e setup-node v7. I pacchetti `@types/react` inutilizzati sono rimossi.
  Nessuno di questi viene distribuito nel pacchetto.

### CI
- **Il lint viene eseguito in CI** su ogni pull request verso `main`, insieme ai test.
- **Prima pubblicazione su setup-node v7**, che non imposta più un token npm segnaposto: questa
  release è la prima verifica reale del workflow di pubblicazione su di essa.

### Dettagli
- [Vite 8 con plugin-react 6 e target del browser fissato](../changelog/2026-12-14-0.0.228-chore-vite-8.md)
- [vite-plugin-svgr 5](../changelog/2026-12-14-0.0.228-chore-vite-plugin-svgr-5.md)
- [eslint-plugin-react-hooks 7](../changelog/2026-12-14-0.0.228-chore-react-hooks-7.md)
- [Actions checkout e setup-node v7](../changelog/2026-12-14-0.0.228-chore-actions-v7.md)
- [Rimozione dei pacchetti di tipi React inutilizzati](../changelog/2026-12-14-0.0.228-chore-remove-react-types.md)
- [Lint in CI](../changelog/2026-12-14-0.0.228-chore-ci-lint.md)
- [Test della build della libreria senza public/](../changelog/2026-12-14-0.0.228-fix-library-build-test-without-public.md)
- [Come una PR Dependabot major entra in un'epic](../changelog/2026-12-14-0.0.228-docs-dependabot-major-epic.md)
- [Aggiornamento del gruppo dev di Dependabot](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-dev-612cbbecc8.md)
- Aggiornamenti di sicurezza Dependabot degli strumenti di sviluppo:
  [cross-spawn](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-cross-spawn-7.1.2.md),
  [undici](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-undici-7.30.5.md),
  [vite 6.4.6](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-vite-6.4.6.md),
  [@babel/core](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-babel-core-7.29.19.md),
  [vitest](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-vitest-4.1.11.md),
  [@humanfs/node](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-humanfs-node-0.16.8.md),
  [minimatch](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-minimatch-3.1.5.md),
  [flatted](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-flatted-3.6.1.md),
  [js-yaml](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-js-yaml-4.3.3.md),
  [brace-expansion](../changelog/2026-12-14-0.0.227-dependabot-npm_and_yarn-brace-expansion-1.1.22.md)

## [0.0.227] — 2026-12-14

### Sicurezza
- **axios aggiornato oltre le sue advisory di runtime.** Il pacchetto ora richiede `axios` `^1.22.0`
  (prima `^1.7.9`), che elimina le advisory high di axios e della sua dipendenza `form-data`.
  Le app host lo ricevono con una normale installazione; nessuna modifica al codice da parte loro.
- **Aggiorna il router nella tua app.** Il peer range di `react-router-dom` resta `^7.1.3`, quindi
  nessuna app host è obbligata ad aggiornare, ma le versioni del router precedenti alla 7.18.7
  hanno advisory high (react-router e `turbo-stream`). La libreria ora è testata con la 7.18.7:
  consigliamo `npm install react-router-dom@^7.18.7` in ogni app host.

### Modificati
- **`ua-parser-js` torna sulla linea 1.x con licenza MIT.** La versione 2.x, usata fino alla 0.0.226,
  ha licenza AGPL-3.0-or-later ed è finita in ogni app host tramite `useDevice`. La libreria ora
  usa la 1.0.42 (MIT). Il valore restituito da `useDevice` è invariato: i pochi nomi che la 1.x
  riporta in modo diverso (`macOS`, `Chrome OS`, `Mobile Chrome`, `Mobile Firefox`) vengono
  rimappati alla forma precedente.
- **`@tailwindcss/vite` non viene più installato da thecore-auth.** Era indicato come dipendenza
  anche se la libreria non lo usa mai: portava nelle app host l'intera catena di build di vite. Se
  la tua app usa `@tailwindcss/vite` nel proprio `vite.config`, deve dichiararlo nel proprio
  `package.json` (le app verificate il 2026-12-11 lo fanno già).
- **sileo 0.1.6.** La libreria dei toast è aggiornata; i toast hanno esattamente lo stesso aspetto
  di prima, dark mode inclusa, perché non è impostato alcun tema per i toast.

### Controlli sulla supply chain
- **Ogni versione pubblicata ora è verificata e tracciabile.** Prima della pubblicazione, le
  dipendenze di runtime vengono sottoposte ad audit (advisory high e critical) e le loro licenze
  vengono confrontate con una allowlist; un errore blocca la pubblicazione. Ogni versione viene
  pubblicata con la provenance di npm e ottiene una GitHub Release con l'SBOM (`sbom.cdx.json`)
  delle sue dipendenze di runtime.
- **Controlli continui.** Un'esecuzione notturna su `main` apre una issue con l'etichetta
  `supply-chain` quando compare una nuova advisory o un problema di licenza, le pull request
  ricevono un report non bloccante e Dependabot propone aggiornamenti ogni lunedì. Le decisioni
  sono registrate nell'ADR 0007.

### Dettagli
- [Licenza MIT di ua-parser-js](../changelog/2026-12-11-0.0.226-fix-ua-parser-js-mit-licence.md)
- [@tailwindcss/vite nelle devDependencies](../changelog/2026-12-11-0.0.226-chore-tailwind-vite-dev-dependency.md)
- [Controllo delle licenze](../changelog/2026-12-11-0.0.226-feature-licence-check.md)
- [Aggiornamenti Dependabot settimanali](../changelog/2026-12-11-0.0.226-chore-dependabot-weekly-updates.md)
- [Report supply-chain sulle pull request](../changelog/2026-12-11-0.0.226-chore-supply-chain-pr-report.md)
- [Gate di pubblicazione, provenance e GitHub Release](../changelog/2026-12-11-0.0.226-chore-publish-provenance-release.md)
- [Esecuzione notturna supply-chain](../changelog/2026-12-11-0.0.226-chore-nightly-supply-chain-run.md)
- [ADR 0007 controlli supply-chain](../changelog/2026-12-11-0.0.226-docs-adr-supply-chain-checks.md)
- [Advisory di runtime di axios e react-router](../changelog/2026-12-11-0.0.226-fix-unblock-runtime-advisories.md)
- [sileo 0.1.6 senza tema per i toast](../changelog/2026-12-13-0.0.226-chore-sileo-0-1-6-no-theme.md)

## [0.0.226] — 2026-12-11

### Documentazione
- **I commenti nel codice ora sono in italiano.** Ogni commento del repository (sorgenti della
  libreria, test, script, git hook, configurazione, template CI e di deploy) è scritto in italiano;
  i termini tecnici e gli identificatori restano in inglese. Le direttive dei tool
  (`eslint-disable…`, `v8 ignore…`, `secret-check: allow`) sono invariate. Nessuna modifica al
  codice: la libreria si comporta esattamente come nella 0.0.225. Se usi i template di
  `setup-deploy`, anche i loro commenti ora sono in italiano; non serve rieseguire `setup-deploy`.

### Dettagli
- [Commenti nel codice in italiano](../changelog/2026-12-11-0.0.225-docs-italian-code-comments.md)

## [0.0.225] — 2026-12-11

### Corretti
- **Un heartbeat con risposta dopo il logout non riporta più in vita la sessione.** Con
  `infiniteSession`, un heartbeat ancora in corso quando l'utente faceva logout riscriveva sul
  dispositivo il token rinnovato, così la persona successiva su un dispositivo condiviso poteva
  trovare l'utente precedente già loggato. La risposta (o l'errore) di un heartbeat ora conta solo se
  la sessione per cui è stato inviato è ancora quella corrente: dopo un logout o un nuovo login viene
  ignorata.
- **Un heartbeat tardivo non disturba più la nuova sessione.** Anche quando veniva ignorato, un
  heartbeat obsoleto passava comunque dagli interceptor di axios: un `401` faceva uscire il nuovo
  utente (con un alert) e, con `renewTokenFromResponse`, il suo token rinnovato poteva sostituire
  quello della nuova sessione. Le risposte dell'heartbeat ora saltano ogni effetto collaterale degli
  interceptor quando la loro sessione è terminata. Le richieste dell'app host restano invariate.
- **Job di deploy più sicuro nel template GitLab CI `setup-deploy`.** La chiave SSH dell'host di
  deploy ora viene verificata quando imposti la nuova variabile CI/CD opzionale `SSH_KNOWN_HOSTS`
  (output di `ssh-keyscan`); senza di essa il job funziona come prima e stampa un avviso. La password
  del registry non compare più nella riga di comando sull'host di deploy. Riesegui `setup-deploy` per
  ottenere il nuovo template.

### Documentazione
- **Usare l'istanza axios autenticata solo verso backend fidati.** Invia il token di sessione a
  qualsiasi URL le venga passato e, con `renewTokenFromResponse`, accetta un token rinnovato da
  qualsiasi risposta. Per URL di terze parti usa un semplice `axios.create()`. Nessuna modifica al
  codice.

### Dettagli
- [Risposta dell'heartbeat dopo il logout](../changelog/2026-12-10-0.0.224-fix-heartbeat-after-logout.md)
- [Heartbeat obsoleto e interceptor di axios](../changelog/2026-12-11-0.0.224-fix-stale-heartbeat-interceptors.md)
- [Chiave SSH dell'host e password del registry nel job di deploy](../changelog/2026-12-11-0.0.224-fix-deploy-ssh-host-key-registry-password.md)
- [Axios autenticato verso backend fidati](../changelog/2026-12-11-0.0.224-docs-authenticated-axios-trusted-backends.md)

## [0.0.224] — 2026-12-10

### Corretti
- **Testo dell'alert di sessione scaduta definito dal codice, su ogni percorso.**
  `getSessionExpiredMessage` (aggiunta nella 0.0.221) decideva solo l'alert del timer della sessione
  in scadenza. Ora decide anche l'alert mostrato quando un token di sessione salvato è già scaduto al
  reload (in entrambe le modalità di sessione) e quando l'heartbeat di una sessione infinita non
  restituisce alcun token di sessione. Senza la prop non cambia nulla (`Sessione scaduta`); con la
  prop, questi due alert mostrano il tuo testo, oppure nessun alert se restituisce `null` o `''`. Il
  logout avviene in ogni caso.

### Dettagli
- [Testo dell'alert di sessione scaduta su ogni percorso](../changelog/2026-12-10-0.0.223-fix-session-expired-alert-all-paths.md)

## [0.0.223] — 2026-12-10

### Documentazione
- **Mostrare gli alert con le proprie rotte.** Un'app host che dichiara le proprie rotte invece di
  montare `PackageRoutes` non vedeva alcun alert di thecore-auth (401, sessione scaduta, errori
  axios): `DefaultLayout` è l'unico componente che disegna l'alert, l'overlay di caricamento, la
  modal e i toast mobile. La nuova sezione "Usare le proprie rotte" (README, riferimento di
  `DefaultLayout`) mostra come usare `DefaultLayout` come layout route, oppure come montare a mano
  `<Alert />` e `<Loading />`. Nessuna modifica al codice.

### Dettagli
- [Documentazione sugli alert con le rotte dell'app host](../changelog/2026-12-10-0.0.222-docs-host-app-routes-alerts.md)

## [0.0.222] — 2026-12-10

### ⚠️ Breaking
- **`closeModal` ora azzera header, footer e callback di annullamento personalizzati.** I valori
  impostati con `setHeaderContent`, `setFooterContent` e `setOnCancel` si propagavano a ogni modale
  successiva, comprese quelle di altre pagine. Ora appartengono alla modale per cui sono stati
  impostati. Se la tua app li impostava una sola volta come valori globali, reimpostali prima di ogni
  `openModal`.

### Aggiunte
- **`config.json` per dispositivo.** `useConfig()` ora espone `deviceConfig`, `saveDeviceConfig()` e
  `clearDeviceConfig()`: una configurazione salvata sul dispositivo (ad esempio il file scelto con
  `ConfigFileReader`) viene memorizzata in IndexedDB e sovrapposta al `/config.json` del bundle,
  chiave per chiave, a ogni avvio. Opt-in: le app che non ne salvano mai una non ottengono alcun
  nuovo database né alcun cambiamento (ADR 0006).
- **Nuovo tentativo di autologin senza ricaricare.** Il nuovo `useAuth().retryAutoLogin()` riesegue
  l'autologin sul posto; il pulsante **Riprova** del fallback predefinito lo usa, e un
  `AutoLoginFallback` personalizzato ora lo riceve come prop `retry`.
- **Fallback con credenziali al login.** Con la nuova chiave di config
  `autoLoginCredentialFallback: true` (e `autoLogin: true`), un autologin fallito mostra il normale
  form di login più un pulsante **Riprova accesso automatico**; una sessione aperta tramite il form
  si comporta come su un'installazione senza autologin. `useAuth()` espone `isCredentialLogin`.
  Disattivato di default.
- **L'intera API di React Router viene riesportata** da `thecore-auth` (`Navigate`,
  `useSearchParams`, …), così le app host non hanno più bisogno di un proprio import di
  `react-router-dom`.

### Corretti
- **Sessione e autologin.** L'autologin invia una sola richiesta al mount invece di due; un reload
  dopo l'autologin mantiene l'utente sulla pagina corrente invece di fare il logout o rieseguire
  l'autologin; le sessioni con token di sessione su un'installazione con autologin ora scadono e
  inviano gli heartbeat; una risposta di heartbeat senza header `token` termina la sessione infinita
  con "Sessione scaduta" invece di rompere ogni richiesta successiva; un token salvato scaduto mostra
  "Sessione scaduta" (non "Token non valido"), una sola volta, anche al secondo esatto di `exp`; il
  timer della sessione in scadenza non scatta più a 0 ms subito dopo un login; una risposta di errore
  con body `null` (diversa da 401/404) mostra l'alert generico e arriva al chiamante come errore
  axios originale invece di un `TypeError`.
- **Pagine di login.** `LoginFormProvider` applica le prop documentate (`title`, `label`,
  `buttonText`, stili, `customVersion`, …); `clearLoginFormOnError` svuota entrambi i campi solo dopo
  un login fallito, un login riuscito svuota sempre la password, e `Login` e `SmartLogin` si
  comportano allo stesso modo; `AuthPage` renderizza i suoi `children` (ripiegando sull'outlet).
- **Config e IndexedDB.** `useConfig().activity` resta aggiornato; un `package.json` dell'app host
  mancante o rotto non sostituisce più l'app con la pagina di errore (la versione resta semplicemente
  vuota); gli helper di `useConfig()` e `useIndexedDB` creano uno store mancante in un database
  esistente, mantengono un `id` pari a `0`, chiudono le proprie connessioni, e `setDataWithAutoId`
  restituisce l'id salvato; `useIndexedDB` segnala "DB non pronto" mentre si apre un nuovo database.
- **Modale.** Una pressione di Escape chiude una sola volta, e Escape non fa nulla se nessuna modale è
  aperta; il focus si sposta nel dialogo all'apertura e Tab resta al suo interno;
  `openModal({ onCancel })` usa la sua opzione `onCancel`; `setOnCancel(fn)` conserva `fn` invece di
  chiamarla subito.
- **Alert, toast e loader.** Un tipo di alert sconosciuto ripiega sull'aspetto info invece di
  mandare in crash la pagina; `DefaultLayout` renderizza un solo alert, non due; `closeAlert`
  nasconde sempre il banner; `useToast().promise` accetta messaggi in semplice stringa; `Loader`
  mantiene un solo gradiente per mount, conta una sola volta ogni voce di `moreGradients` e lascia la
  pagina dopo il fade-out (non blocca più i click); `LogoLoader` e `Loader` vengono renderizzati
  senza `Logo`; un timer `showLoadingFor` precedente non nasconde più in anticipo un caricamento
  successivo (vince la scadenza più recente, e `setIsLoading` annulla un timer in sospeso).
- **Input e form.** `SwitchRadio`, `SingleSelect` e `MultiSelect` sono utilizzabili con la tastiera e
  gli screen reader (`MultiSelect` ora è una combobox); le opzioni di `SingleSelect` non inviano più
  il form che le contiene; `MultiSelect` mostra `0` e i valori di visualizzazione numerici e la sua
  ricerca non va più in crash sui numeri; `Input` e `InputLabel` non aggiungono più una classe
  `undefined`; `useForm().resetForm` ripristina i valori del primo render e `removeFile` su un campo
  vuoto non fa nulla invece di andare in crash.
- **Hook di storage.** `useStorage` non manda più in crash l'app quando la scrittura o la rimozione
  su `localStorage` fallisce (storage bloccato, quota piena), e il suo setter e `remove` (e quelli di
  `useAuthStorage`) sono stabili tra i render come quello di `useState`.
- **Routing.** Un URL sconosciuto mostra la pagina di errore invece di una schermata vuota;
  `PackageRoutes` non va più in crash quando la pagina host non ha un link favicon, e la sua favicon
  predefinita ora è inclusa nella libreria.
- **Date e dispositivi.** `toDateValue` restituisce il giorno di calendario locale; `useDevice`
  riporta un iPad mascherato come iPad su iOS e imposta `isDesktop` per TV, console e altri
  dispositivi non mobili; `useEnvironmentInfo` riporta il sistema di numerazione e il calendario
  predefiniti della lingua.
- **Componenti SPOT RFID.** `ConfigFileReaderAllBrowser` mostra il suggerimento per iOS sugli iPad
  attuali e accetta lo stesso `config.json` scelto di nuovo; i pulsanti di logout e indietro di
  `Header` e il logo predefinito hanno nomi accessibili.

### Modificati
- **`react-router-dom` ora è una dipendenza condivisa (peer)** (ADR 0004), così app host e libreria
  usano un solo Router. npm ≥ 7 la installa per te; se la tua app la dichiara, rimuovila dal
  `package.json` e importa il router da `thecore-auth` (un'app su una major del router diversa dalla
  7 ottiene un errore `ERESOLVE` finché non passa alla v7).
- **Documentazione corretta per corrispondere al codice:** cosa mostra il fallback predefinito
  dell'autologin, `parseUtcToLocal` (l'orologio locale mostra l'ora dell'orologio UTC) e
  `useViewportHeight` (`--vh` non segue la tastiera su schermo).

### Interni
- Il codice esistente ora è coperto da ~1200 test (Vitest + React Testing Library) con una soglia di
  copertura del 100% in CI; ogni bug sopra è stato trovato da questa suite (ADR 0002).
- Refactor senza cambiamenti di comportamento: rami irraggiungibili rimossi dagli helper IndexedDB di
  `useConfig()`, da `ModalMain`, dai toast di `Dashboard`, dalle opzioni `Toaster` di `DefaultLayout`
  e da `FileDropzone`.
- Le correzioni al calendario delle festività (`useCalendar`, `CalendarExample`) sono state fatte
  prima della sua rimozione in `0.0.220` e non vengono rilasciate.

### Dettagli
- [Il close della modale azzera gli slot personalizzati](../changelog/2026-12-05-0.0.218-fix-modal-close-resets-custom-slots.md)
- [config.json per dispositivo](../changelog/2026-12-10-0.0.221-feature-device-config.md)
- [Nuovo tentativo di autologin](../changelog/2026-12-04-0.0.218-feature-autologin-retry.md)
- [Fallback con credenziali al login](../changelog/2026-12-04-0.0.218-feature-autologin-credential-fallback.md)
- [Il router come dipendenza condivisa](../changelog/2026-12-10-0.0.220-feature-router-shared-dependency.md)
- [Inviare una sola richiesta di autologin al mount del provider](../changelog/2026-12-03-0.0.218-fix-autologin-duplicate-request.md)
- [Mantenere funzionante il gestore generico degli errori di Axios quando il body dell'errore è null](../changelog/2026-12-03-0.0.218-fix-axios-null-error-body.md)
- [Mantenere aggiornata l'attività dell'utente nella config](../changelog/2026-12-03-0.0.218-fix-config-activity-stale.md)
- [Mostrare "Sessione scaduta" per un token di sessione salvato scaduto](../changelog/2026-12-03-0.0.218-fix-expired-session-token-alert.md)
- [Creare uno store IndexedDB mancante in un database esistente](../changelog/2026-12-03-0.0.218-fix-indexeddb-second-store.md)
- [Armare il timer della sessione in scadenza con la durata di sessione calcolata](../changelog/2026-12-03-0.0.218-fix-session-timer-stale-length.md)
- [Documentare cosa mostra il fallback predefinito dell'autologin](../changelog/2026-12-04-0.0.218-docs-autologin-fallback-reference.md)
- [Alert ripiega sull'aspetto info per un tipo di alert sconosciuto](../changelog/2026-12-04-0.0.218-fix-alert-unknown-type-fallback.md)
- [Il token backend non viene verificato come token di sessione](../changelog/2026-12-04-0.0.218-fix-autologin-backend-token-reload.md)
- [Le sessioni con token di sessione mantengono i timer quando l'autologin è configurato](../changelog/2026-12-04-0.0.218-fix-autologin-timers-session-token.md)
- [Mantenere l'id 0 e restituire l'id salvato in setDataWithAutoId di ConfigContext](../changelog/2026-12-04-0.0.218-fix-config-auto-id-zero.md)
- [Renderizzare l'app host senza versione quando il suo package.json non è leggibile](../changelog/2026-12-04-0.0.218-fix-config-package-json-fallback.md)
- [Mostrare il suggerimento per iOS sugli iPad che inviano uno user agent macOS](../changelog/2026-12-04-0.0.218-fix-config-reader-ipad-hint.md)
- [Renderizzare un solo alert in DefaultLayout](../changelog/2026-12-04-0.0.218-fix-default-layout-single-alert.md)
- [L'heartbeat senza token di sessione termina la sessione infinita](../changelog/2026-12-04-0.0.218-fix-heartbeat-missing-session-token.md)
- [Mantenere un id pari a 0 in setWithAutoId di useIndexedDB](../changelog/2026-12-04-0.0.218-fix-indexeddb-auto-id-zero.md)
- [Creare ogni store quando gli hook useIndexedDB condividono un database](../changelog/2026-12-04-0.0.218-fix-indexeddb-hook-second-store.md)
- [Azzerare lo stato di pronto di useIndexedDB mentre si apre un nuovo database](../changelog/2026-12-04-0.0.218-fix-indexeddb-ready-on-db-change.md)
- [Input e InputLabel non aggiungono più una classe undefined quando la prop style è omessa](../changelog/2026-12-04-0.0.218-fix-input-style-undefined-class.md)
- [Loader mantiene un solo gradiente per mount](../changelog/2026-12-04-0.0.218-fix-loader-gradient-per-mount.md)
- [Loader conta una sola volta ogni gradiente extra](../changelog/2026-12-04-0.0.218-fix-loader-more-gradients-once.md)
- [Loader: rimuovere l'overlay dalla pagina dopo il fade-out](../changelog/2026-12-04-0.0.218-fix-loader-unmount-after-fade.md)
- [LogoLoader renderizza solo l'anello dello spinner senza Logo](../changelog/2026-12-04-0.0.218-fix-logo-loader-without-logo.md)
- [La modale esegue l'azione di chiusura una sola volta per pressione di Escape](../changelog/2026-12-04-0.0.218-fix-modal-escape-single-close.md)
- [La modale ignora Escape quando è chiusa](../changelog/2026-12-04-0.0.218-fix-modal-escape-while-closed.md)
- [Modale: il focus si sposta nel dialogo all'apertura e Tab resta al suo interno](../changelog/2026-12-04-0.0.218-fix-modal-focus-on-open.md)
- [openModal annulla tramite la sua opzione onCancel](../changelog/2026-12-04-0.0.218-fix-modal-open-on-cancel.md)
- [Conservare la callback passata a setOnCancel di ModalProvider](../changelog/2026-12-04-0.0.218-fix-modal-set-on-cancel.md)
- [Mostrare l'id 0 di una voce di MultiSelect senza chiave di visualizzazione](../changelog/2026-12-04-0.0.218-fix-multiselect-id-zero-display.md)
- [Mostrare la pagina di errore su una route sconosciuta](../changelog/2026-12-04-0.0.218-fix-package-routes-catch-all.md)
- [PackageRoutes viene renderizzato senza un link favicon nella pagina host](../changelog/2026-12-04-0.0.218-fix-package-routes-missing-favicon.md)
- [Renderizzare le opzioni di SingleSelect con type="button"](../changelog/2026-12-04-0.0.218-fix-single-select-button-type.md)
- [Header SPOT RFID: dare un nome ai pulsanti di logout e indietro e al logo predefinito](../changelog/2026-12-04-0.0.218-fix-spot-rfid-header-button-names.md)
- [Riportare un iPad mascherato come iPad su iOS in useDevice](../changelog/2026-12-04-0.0.218-fix-use-device-masked-ipad.md)
- [Riportare il sistema di numerazione e il calendario predefiniti della lingua in useEnvironmentInfo](../changelog/2026-12-04-0.0.218-fix-use-environment-info-locale-defaults.md)
- [Ripristinare useForm agli initialValues del primo render](../changelog/2026-12-04-0.0.218-fix-use-form-reset-initial-values.md)
- [useStorage non lancia più eccezioni quando la scrittura o la rimozione su localStorage fallisce](../changelog/2026-12-04-0.0.218-fix-use-storage-write-guard.md)
- [AlertProvider: closeAlert nasconde sempre il banner dell'alert](../changelog/2026-12-05-0.0.218-fix-alertprovider-closealert-hides.md)
- [AuthPage renderizza i suoi children, ripiegando sull'outlet](../changelog/2026-12-05-0.0.218-fix-authpage-children.md)
- [Svuotare il form di login in base all'esito del login su Login e Smart login](../changelog/2026-12-05-0.0.218-fix-clear-login-form-on-error.md)
- [SwitchRadio, SingleSelect e MultiSelect accessibili](../changelog/2026-12-05-0.0.218-fix-inputs-accessibility.md)
- [LoadingProvider: un timer showLoadingFor precedente non nasconde più in anticipo un caricamento successivo](../changelog/2026-12-05-0.0.218-fix-loading-timer-latest-deadline.md)
- [LoginFormProvider applica le prop documentate come valori iniziali](../changelog/2026-12-05-0.0.218-fix-login-form-provider-props.md)
- [Includere nel bundle la favicon predefinita di PackageRoutes](../changelog/2026-12-05-0.0.218-fix-packageroutes-default-favicon.md)
- [Setter e remove stabili di useStorage](../changelog/2026-12-05-0.0.218-fix-stable-storage-setters.md)
- [useToast promise accetta messaggi in semplice stringa](../changelog/2026-12-05-0.0.218-fix-use-toast-promise-string-messages.md)
- [useDevice: isDesktop per i dispositivi che non sono né mobili né tablet](../changelog/2026-12-05-0.0.218-fix-usedevice-isdesktop-other-devices.md)
- [useForm: removeFile non fa nulla su un campo senza file](../changelog/2026-12-05-0.0.218-fix-useform-remove-file-empty-field.md)
- [Documentare parseUtcToLocal per come si comporta](../changelog/2026-12-10-0.0.221-docs-parse-utc-to-local-behavior.md)
- [Documentare che useViewportHeight non segue la tastiera su schermo](../changelog/2026-12-10-0.0.221-docs-viewport-height-keyboard.md)
- [ConfigFileReaderAllBrowser: scegliere di nuovo lo stesso config.json](../changelog/2026-12-10-0.0.221-fix-config-reader-same-file-repick.md)
- [Mostrare 0 e i valori di visualizzazione numerici in MultiSelect](../changelog/2026-12-10-0.0.221-fix-multiselect-numeric-display-text.md)
- [toDateValue restituisce il giorno di calendario locale](../changelog/2026-12-10-0.0.221-fix-to-date-value-local-day.md)
- [Token di sessione scaduto dal secondo exp in poi in ogni controllo](../changelog/2026-12-10-0.0.221-fix-token-expiry-boundary-second.md)
- Voci su suite di test e refactor: vedi le sezioni `0.0.218`–`0.0.221` di [CHANGELOG.md](../../../CHANGELOG.md)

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
