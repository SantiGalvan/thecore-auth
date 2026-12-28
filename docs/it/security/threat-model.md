# Threat model

Quali rischi thecore-auth accetta e quali mitiga, così come rilasciati nella fase 1 del percorso
verso la 1.0.0 (la spec di CRA readiness, #375). È scritto per i maintainer delle app host: per ogni
rischio dice cosa fa thecore-auth e cosa resta a carico dell'app host e del suo backend.

Come segnalare una vulnerabilità: [`SECURITY.md`](../SECURITY.md). Come viene gestita una
segnalazione: [gestione delle vulnerabilità](vulnerability-handling.md). La decisione alla base di
entrambi e di questo documento: [ADR 0010](../adr/0010-cra-manufacturer-readiness.md).

## Ambito e presupposti

thecore-auth gira nel browser, dentro l'app host. Protegge ciò che gestisce lato client: le
credenziali che memorizza, le richieste che invia, ciò che scrive in console e l'integrità del
pacchetto pubblicato. Non può imporre nulla sul server.

- **Decide il backend.** Ogni token è validato, e ogni azione autorizzata, dal backend dell'app
  host. Un token che il client accetta non prova nulla al backend.
- **La pagina è un'unica zona di fiducia.** Qualsiasi script in esecuzione nella pagina dell'app host
  (il suo codice, le sue dipendenze, uno script iniettato) può leggere ciò che thecore-auth
  memorizza e chiamare ciò che espone.
- **`config.json` è pubblico.** Viene servito al browser come qualsiasi file statico: ogni valore al
  suo interno può essere letto da chiunque riesca a caricare l'app.

## Asset

| Asset | Dove si trova | Chi può usarlo |
|-------|---------------|----------------|
| **Token di sessione** | Un JWT restituito dal login, memorizzato in `localStorage` sotto `accessToken`, inviato come `Authorization: Bearer` dalle istanze di `createAxiosInstances` | Chi lo possiede agisce come l'utente fino alla scadenza |
| **Backend token** | La chiave `backendToken` di `config.json`; dopo un autologin anche in `localStorage` sotto `accessToken`, inviato con ogni richiesta dell'istanza | Chi lo possiede agisce come l'utente dell'autologin, senza scadenza |
| **Dati utente** | L'utente restituito dal backend, memorizzato in `localStorage` sotto `user` | Dati personali dell'utente connesso |
| **Il pacchetto npm** | Il tarball `thecore-auth` e la GitHub Release di ogni versione | Codice che gira in ogni app host |

## Riepilogo

| # | Rischio | Stato | Fino a |
|---|---------|-------|--------|
| 1 | [Token di sessione in `localStorage`](#1-token-di-sessione-in-localstorage) | **Accettato**, mitigazioni richieste all'app host | Fase 2 (Odoo #7261) |
| 2 | [Backend token pubblico e senza scadenza](#2-backend-token-pubblico-e-senza-scadenza) | **Accettato** per l'autologin legacy, mitigazioni richieste al backend | Fase 2 (Odoo #7260) |
| 3 | [Token scritti in console](#3-token-scritti-in-console) | **Mitigato** (#377, #386) | — |
| 4 | [Credenziale inviata a, o rinnovata da, altre origini](#4-credenziale-inviata-a-o-rinnovata-da-altre-origini) | **Mitigato, opt-in** fino alla 1.0.0 (#376) | Default dalla 1.0.0 |
| 5 | [Supply chain](#5-supply-chain) | **Mitigato** (ADR 0007, 0008, 0011) | — |
| 6 | [Password mostrata a schermo](#6-password-mostrata-a-schermo) | **Mitigato** per default, **accettato** con `passwordReveal: "timed"` o `"toggle"` (#517, #537) | — |

## 1. Token di sessione in `localStorage`

**Minaccia.** `localStorage` è leggibile da ogni script dell'origine della pagina. Una falla di
cross-site scripting (XSS) in un punto qualsiasi dell'app host, o uno script compromesso che questa
carica, può leggere il token di sessione e l'utente memorizzato e inviarli altrove. L'attaccante
chiama poi il backend come l'utente fino alla scadenza del token, anche da un altro dispositivo.

**Stato: accettato fino alla fase 2.** La fase 1 non cambia dove viene memorizzato il token:
spostarlo (per esempio in un cookie `HttpOnly` impostato dal backend) richiede un design lato
backend che si sta decidendo in Odoo #7261, e romperebbe ogni app host senza una major (ADR 0009).

**Cosa fa thecore-auth.** Limita per quanto tempo un token rubato è utilizzabile, non se possa essere
rubato: con `infiniteSession: false` la sessione termina alla scadenza del token, un token senza un
`exp` futuro viene rifiutato al ricaricamento, e il logout rimuove `accessToken` e `user` da
`localStorage`. Non scrive mai il token in console (rischio 3).

**Cosa deve fare l'app host.**

- Servire una **Content Security Policy rigorosa**: `script-src` limitato alla propria origine
  (niente `'unsafe-inline'`, niente `'unsafe-eval'`, niente host di script di terze parti che non
  controlli), e `connect-src` limitato ai propri backend, così uno script iniettato non può né
  essere eseguito né inviare il token all'esterno.
- **Non renderizzare mai HTML non sanificato**: niente `dangerouslySetInnerHTML`, `innerHTML` o
  `document.write` con dati provenienti da utenti, URL o backend, a meno che non siano prima
  sanificati.
- Mantenere breve la durata del token sul backend e preferire `infiniteSession: false` dove l'app
  lo consente.

## 2. Backend token pubblico e senza scadenza

**Minaccia.** Con l'autologin, `backendToken` si trova in `config.json`, che è pubblico (vedi i
[presupposti](#ambito-e-presupposti)). Chiunque riesca a caricare l'app può leggerlo e chiamare il
backend come l'utente dell'autologin. Non è un JWT e non scade mai: resta valido finché il backend
non lo revoca. Dopo un autologin viene memorizzato anche in `localStorage`, quindi vale anche per
lui il rischio 1.

**Stato: accettato per l'autologin legacy fino alla fase 2.** I prodotti downstream in produzione
(MyTrack) dipendono dall'autologin; la fase 2 lo sostituisce con metodi di login sicuri
(Odoo #7260), e la linea 1.0.0 depreca `backendToken`. Fino ad allora thecore-auth lo mantiene
funzionante invariato.

**Cosa fa thecore-auth.** Non scrive mai il backend token in console (rischio 3), salta su di esso i
controlli del token di sessione e il rinnovo del token dalla risposta e, quando `trustedOrigins` è
impostato, lo invia solo alle origini fidate (rischio 4). L'hook pre-commit del repository, attivo dove
`core.hooksPath` punta a `.githooks` (come nel dev container), blocca il commit di un valore
`backendToken` tra virgolette di 8 caratteri o più.

**Cosa devono fare l'app host e il suo backend.**

- Usare l'autologin solo dove serve (chioschi, dispositivi condivisi o dedicati); altrove lasciare
  `autoLogin` disattivato e `backendToken` vuoto.
- Sul backend, **limitare ciò che il backend token autorizza** a quanto serve alla schermata di
  autologin: un utente o ruolo dedicato, nessun diritto amministrativo, nessun accesso ai dati di
  altri utenti.
- **Ruotarlo**: periodicamente, ogni volta che se ne va qualcuno che lo conosceva, e subito se potrebbe
  essere trapelato. Ruotarlo significa un nuovo valore nel `config.json` distribuito e il vecchio
  revocato sul backend.
- Dove la rete lo permette, limitare da dove il backend lo accetta (per esempio gli indirizzi dei
  dispositivi che eseguono l'autologin).

## 3. Token scritti in console

**Minaccia.** I log del browser finiscono negli screenshot di supporto, nelle registrazioni
condivise, nei servizi di raccolta errori e nelle sessioni di debug remoto. Un token scritto in
console viaggia con loro.

**Stato: mitigato (#377, #386).** thecore-auth non scrive mai in console il valore del token di sessione
né quello del backend token, qualunque cosa dicano `tokenLog` e `isDebug`:

- `tokenLog` è deprecato e non ha effetto; quando è `true`, registra un warning per ogni
  caricamento di pagina chiedendo di rimuovere la chiave. Viene rimosso nella 1.0.0.
- Un login, un heartbeat o un autologin falliti registrano solo il messaggio di errore e lo status
  HTTP, mai l'oggetto errore di axios, il cui `config` porta l'header `Authorization` e il corpo
  del login.
- La pagina esportata `Dashboard` segue la stessa regola: una richiesta utenti fallita registra un
  testo fisso, il messaggio di errore e lo status HTTP (#386, dalla 0.0.231).
- `isDebug` resta disponibile alle app host per i propri log.

**Cosa deve fare l'app host.** Applicare la stessa regola ai propri log: non registrare mai un
token, un oggetto errore di axios o la config di una richiesta, e tenere `isDebug` disattivato in
produzione.

## 4. Credenziale inviata a, o rinnovata da, altre origini

**Minaccia.** Un'istanza di `createAxiosInstances` aggiunge `Authorization: Bearer <token>` a ogni
richiesta. Usata verso l'URL di una terza parte, consegna a quel servizio la credenziale
dell'utente (o il backend token). Con `renewTokenFromResponse: true`, un header `Token` in una
qualsiasi risposta 2xx sostituisce il token di sessione, quindi una terza parte potrebbe anche
impostare la sessione.

**Stato: mitigato, opt-in fino alla 1.0.0 (#376, [ADR 0012](../adr/0012-trusted-origins.md)).** Le
origini fidate sono l'origine di `baseUri` più le origini elencate in `trustedOrigins`:

- **Chiave presente** (anche `[]`): una richiesta verso un'origine non fidata parte senza
  `Authorization` (non viene bloccata), qualunque sia la capitalizzazione dell'header e anche
  quando l'ha impostato l'app host stessa; con `renewTokenFromResponse: true`, un token rinnovato
  viene adottato solo da una risposta di un'origine fidata (il login e l'heartbeat leggono comunque
  il proprio header `Token` dagli endpoint di `config.json`). Le origini si confrontano per
  schema, host e porta; un URL non analizzabile conta come non fidato; una voce non valida viene
  ignorata con un warning.
- **Chiave assente**: l'istanza si comporta come prima, e il rischio resta aperto.
- **Dalla 1.0.0** una chiave assente significa `[]`: è fidata solo `baseUri`.

**Cosa deve fare l'app host.** Aggiungere subito `trustedOrigins`, elencando ogni altro backend
chiamato con l'istanza (spesso `[]`), e usare un semplice `axios.create()` per gli URL di terze
parti.

## 5. Supply chain

**Minaccia.** Una dipendenza con una vulnerabilità nota, o una licenza che l'app host non può
accettare, raggiunge il pacchetto pubblicato; oppure un tarball non costruito da questo repository
viene pubblicato con il suo nome.

**Stato: mitigato.**

- **SBOM runtime** ([ADR 0007](../adr/0007-supply-chain-checks.md),
  [ADR 0008](../adr/0008-release-evidence.md)): la GitHub Release di ogni versione pubblicata porta
  l'SBOM CycloneDX delle dipendenze runtime, il suo `.sha256`, il report dei test, il riepilogo
  della coverage, il file VEX, il report dell'audit e il report delle licenze; l'SBOM viene
  verificato, e tutti i file sono archiviati in una Release in draft, prima che la versione venga
  caricata su npm.
- **Audit a ogni severità, con VEX** ([ADR 0011](../adr/0011-audit-every-severity-with-vex.md)):
  la publish e la run notturna si bloccano su qualsiasi advisory di una dipendenza runtime che uno
  statement valido di `vex.cdx.json` non risolva; il file VEX è allegato alla Release.
- **Controllo delle licenze** (ADR 0007): negato per default; GPL, AGPL, SSPL e BUSL non possono mai
  entrare nell'albero runtime.
- **Provenance** (ADR 0007): il tarball è pubblicato con la provenance di npm, legata a questo
  repository e al suo workflow di publish.
- **Trusted publishing e staged publishing** ([ADR 0017](../adr/0017-trusted-staged-publishing.md)):
  il workflow non possiede alcun token npm; npm accetta solo `publish.yml` eseguito da `main`, e solo
  per mettere in stage una versione, che nessuno può installare finché il maintainer non la approva
  con la 2FA. Il job che può fare lo stage non esegue alcun codice delle devDependencies.
- **`main` protetto** (ADR 0010): nulla arriva su `main` senza una pull request e un check `test`
  verde, eccetto il bump di versione del maintainer.

**Rischio residuo.** Un account npm compromesso del maintainer, 2FA compresa, può ancora pubblicare;
un account GitHub rubato, da solo, può soltanto mettere in stage una versione. In entrambi i casi si
tratta di un incidente grave che segue il
[percorso dell'art. 14](vulnerability-handling.md#percorso-dellart-14). Una devDependency compromessa
può ancora alterare i file compilati prima che vengano messi in stage, e l'approvazione non lo
rileva: la difesa sono il lockfile, le action fissate e Dependabot. Un advisory pubblicato dopo una
release viene intercettato dalla successiva run notturna, non retroattivamente.

**Cosa può fare l'app host.** Eseguire `npm audit signatures` per verificare la provenance, verificare
l'SBOM con `sha256sum -c`, e usare l'SBOM e il file VEX della Release nella propria gestione delle
vulnerabilità (vedi "Release evidence" in [`DOCUMENTATION_IT.md`](../../../DOCUMENTATION_IT.md#release-evidence)).

## 6. Password mostrata a schermo

**Minaccia.** Il login accessibile può, se l'installazione lo richiede, mostrare in chiaro la
password digitata. Chiunque veda lo schermo la legge: una persona alle spalle dell'utente, una
telecamera, una condivisione o registrazione dello schermo. Su un terminale condiviso, una password
lasciata visibile può essere letta anche dalla persona successiva che prende il dispositivo.

**Stato: mitigato per default, accettato con `passwordReveal: "timed"` o `"toggle"` (#517, #537,
[ADR 0018](../adr/0018-accessible-login-is-opt-in.md)).**

- Senza `accessibleLogin: true`, `Login` non aggiunge alcun controllo per mostrare la password.
- **`"never"`**, il default: il controllo non esiste, nemmeno con `accessibleLogin: true`. Un valore
  sconosciuto conta come `"never"`, quindi un errore nella config non espone la password.
- Con `"timed"` o `"toggle"`, la password all'inizio è nascosta e solo l'utente può mostrarla. Torna
  nascosta con una seconda pressione, a ogni invio e quando la pagina va in background, standby
  incluso.
- **`"timed"`**: la password torna nascosta anche 10 secondi dopo la pressione che l'ha mostrata, e la
  digitazione non prolunga questo tempo.
- **`"toggle"`**: nessun limite di tempo. L'installazione che lo sceglie accetta che una password
  lasciata visibile resti leggibile finché la pagina è in primo piano.

**Rischio residuo.** Con `"timed"` la password è leggibile fino a 10 secondi a ogni pressione.
Microsoft Edge aggiunge un proprio controllo ai campi password: `Login` lo nasconde solo con
`accessibleLogin: true`, qualunque cosa dica `passwordReveal`.

**Cosa deve fare l'app host.** Non impostare `passwordReveal` a `"timed"` o `"toggle"` sui terminali
condivisi e sugli schermi esposti al pubblico; dove gli altri dispositivi usano uno di questi valori,
una configurazione del dispositivo può impostare `"never"` per un singolo dispositivo. Senza il login
accessibile, nascondere il controllo di Edge con la regola CSS
`input::-ms-reveal { display: none; }`. Scegliere `"toggle"` solo dove lo schermo è visto unicamente
dal suo utente.

## Fuori ambito

- La sicurezza del backend: emissione e validazione dei token, autorizzazione, rate limiting.
- Il codice e le dipendenze proprie dell'app host, oltre alle mitigazioni richieste sopra.
- La fase 2 (metodi di login sicuri, memorizzazione del token, contatto di
  sicurezza: Odoo #7259, #7260, #7261), che aggiornerà i rischi 1 e 2 di questo documento.
