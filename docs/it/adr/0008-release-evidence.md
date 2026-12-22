# 8. Release evidence

Data: 2026-12-14

## Stato

Accettata

## Contesto

L'ADR 0007 ha dato a ogni versione pubblicata una GitHub Release con il proprio SBOM runtime, ma
nient'altro mostrava cosa avesse controllato la run di publish. Il workflow di publish eseguiva
`npm test` senza lint e senza le soglie di coverage al 100% che ogni pull request deve superare
(ADR 0002), non produceva alcun report dei test, e l'SBOM non aveva un checksum e non veniva
verificato prima di `npm publish`. Sulle pull request l'SBOM non veniva generato affatto, quindi un
SBOM rotto sarebbe emerso solo durante il rilascio.

La linea CI ATOM dell'azienda (Gabriele Tassoni, `gabrieletassoni/thecore`,
`.github/workflows/atom-ci.yml@atom-ci/v3`) pubblica già questa evidence per le sue gem: un report
JUnit e la coverage come artifact della run a ogni push e PR, un SBOM CycloneDX con un `.sha256`
generato in ogni momento, un publish che parte solo quando ogni controllo è verde e solo dopo
`sbom-verify`, e una GitHub Release con l'SBOM, il suo `.sha256` e il report JUnit, chiamata
`<gem>-<version>`.

## Decisione

1. **Release evidence** (`CONTEXT.md`): la GitHub Release `vX.Y.Z` di ogni versione pubblicata
   contiene, tutti prodotti dalla run che l'ha pubblicata:
   ```
   thecore-auth-X.Y.Z.cdx.json                  runtime SBOM (CycloneDX)
   thecore-auth-X.Y.Z.cdx.json.sha256           its checksum, `sha256sum` format
   thecore-auth-X.Y.Z-junit.xml                 test report (JUnit XML)
   thecore-auth-X.Y.Z-coverage-summary.json     coverage summary (istanbul json-summary)
   thecore-auth-X.Y.Z.vex.cdx.json              VEX statements read by the audit (CycloneDX)
   ```
   Le Release pubblicate prima di questa decisione mantengono il loro unico `sbom.cdx.json`.
   *(Modificata il 2026-12-15, #379: il file VEX è il quinto asset, dopo gli altri quattro nello
   stesso ordine; vedi ADR 0011.)*
   *(Modificata il 2026-12-22: altri due asset, entrambi limitati alle dipendenze runtime, quindi
   l'elenco sale a sette:*
   ```
   thecore-auth-X.Y.Z-audit.json                advisories found and VEX statements applied
   thecore-auth-X.Y.Z-licences.json             licence and verdict of every package
   ```
   *Le Release fino alla 0.0.238 mantengono i loro cinque.)*
2. **Nessun SBOM verificato, nessuna pubblicazione.** `npm run sbom:verify`
   (`scripts/sbomVerify.js`, testato con vitest come CLI, come `licenceCheck.js`) controlla che
   l'SBOM esista e non sia vuoto, che il suo `.sha256` corrisponda, che `bomFormat` sia
   `CycloneDX` e che `metadata.component` indichi `thecore-auth` alla versione di `package.json`.
   Un fallimento ferma il workflow prima di `npm publish`.
3. **Il publish esegue i gate delle pull request.** `publish.yml` resta un unico job, con gli step
   in quest'ordine: SBOM runtime e `.sha256` → `sbom:verify` → audit runtime → controllo licenze →
   `npm run lint` → `npm run test:coverage` con il reporter JUnit → build → `npm publish` → GitHub
   Release con la release evidence. L'ordine degli step è il gate.
   *(Modificata il 2026-12-22: le dipendenze sono installate con `npm ci`, e la Release viene prima,
   come draft: build → Release in draft con tutti e sette gli asset → `npm publish` → il draft
   diventa pubblico. Ora un upload fallito ferma il pacchetto, quindi nessuna versione è pubblica su
   npm senza che la sua evidence sia archiviata.)*
   *(Modificata il 2026-12-22 dall'ADR 0017: tre job invece di uno, e `npm stage publish` invece di
   `npm publish`; l'ordine dei gate non cambia.)*
4. **Una riesecuzione completa un rilascio a metà.** Quando `npm view thecore-auth@X.Y.Z` trova la
   versione già pubblicata, la run salta `npm publish` e crea comunque la Release, con evidence
   rigenerata da quella run sullo stesso commit.
   *(Modificata il 2026-12-17, #432: anche un push su `main` che modifica `package.json` senza un
   Version bump raggiunge questo step. Quando la versione era già su npm prima dello step
   di publish e la Release `vX.Y.Z` esiste già, lo step della Release non fa nulla e la run termina
   verde; quando la Release esiste ma questa run ha appena pubblicato la versione, lo step fallisce,
   perché quella Release non può contenere l'evidence della run che ha pubblicato. Il salto resta
   dentro lo step, senza `if:`.)*
   *(Modificata il 2026-12-21, #434: lo step non fa nulla solo quando quella Release contiene la
   release evidence completa: tutti e cinque gli asset versionati in stato `uploaded` e la Release
   non in draft. Un upload fallito lascia un draft con meno asset; su una Release parziale lo step
   fallisce ed elenca cosa manca, e il rimedio è cancellare la Release (non il tag) e rieseguire il
   workflow, che la ricrea con l'evidence di quella run. Lo step non carica mai asset su una
   Release esistente né la cancella da solo.)*
   *(Modificata il 2026-12-22, in sostituzione delle due modifiche precedenti: con il draft per
   primo, una Release pubblica è completa per costruzione, e una riesecuzione agisce in base a ciò
   che trova.)*

   | Versione su npm | Release `vX.Y.Z` | Cosa fa la run |
   |---|---|---|
   | no | nessuna | Percorso normale: draft, publish, rende pubblica |
   | no | draft | Cancella il draft e lo ricrea con la propria evidence |
   | no | pubblica | Fallisce: quella Release non può contenere l'evidence di questa run |
   | sì | draft con tutti e sette gli asset caricati | Rende pubblico quel draft: contiene l'evidence della run che ha pubblicato |
   | sì | draft, incompleto | Fallisce ed elenca cosa manca; decide il maintainer |
   | sì | pubblica | Nulla, e la run termina verde |
   | sì | nessuna | Come prima: crea la Release con l'evidence di questa run |

   *Il tag punta sempre al commit la cui run ha pubblicato la versione: rendere pubblico un draft
   mantiene il commit memorizzato al suo interno, e l'ultima riga prende il commit da npm
   (`gitHead`). Un errore di npm o di GitHub ferma la run e non conta mai come "nessuna". Le run di
   publish sono messe in coda e non si annullano mai a vicenda. (#480)*

   *(Sostituita il 2026-12-22 dalla tabella dell'ADR 0017, che aggiunge il draft di una staged
   version.)*

5. **Evidence su ogni pull request.** `test.yml` carica un artifact `test-reports` (JUnit XML, HTML
   della coverage e `coverage-summary.json`) e scrive i conteggi dei test e la coverage nel job
   summary con uno step proprio. `supply-chain-report.yml` genera l'SBOM runtime e il suo
   `.sha256`, esegue `sbom:verify` e carica un artifact `sbom`. Gli artifact delle run sono
   conservati 30 giorni.
6. **JUnit solo in CI.** I workflow aggiungono il reporter JUnit da riga di comando
   (`--reporter=default --reporter=junit --outputFile.junit=reports/junit.xml`); un `npm test`
   locale non scrive alcun report. `json-summary` entra tra i reporter della coverage in
   `vite.config.js`, dato che finisce nella cartella ignorata `coverage/`.
   *(Modificata il 2026-12-22, #494: `npm run readme-metrics`, lanciato al version bump, aggiunge il
   reporter allo stesso modo per contare i test del README. Un semplice `npm test` continua a non
   scrivere alcun report.)*
7. **Immutable Releases** *(aggiunta il 2026-12-22)*. Dopo la prima release che va a buon fine nel
   nuovo ordine, il maintainer abilita le immutable releases di GitHub nelle impostazioni del
   repository: gli asset e il tag di una Release pubblica non possono più cambiare.

## Opzioni considerate

- **Dividere `publish.yml` in job concatenati con `needs`, come fa la CI ATOM**: scartata. La
  pipeline dura pochi minuti; in un solo job l'ordine degli step già condiziona il publish e i file
  restano su disco, senza passaggi di artifact che possano fallire.
  *(Ribaltata il 2026-12-22 dall'ADR 0017: con il trusted publishing, il job che può pubblicare non
  deve eseguire il codice delle devDependencies.)*
- **Un'action di terze parti per i report dei test (es. `dorny/test-reporter`)**: scartata.
  Aggiungerebbe una dipendenza di terze parti alla pipeline mentre l'ADR 0007 le sta riducendo; un
  job summary scritto dal workflow stesso fornisce i conteggi.
- **Allegare l'HTML della coverage alla Release**: scartata. È una cartella, non un file; il JSON di
  riepilogo prova il gate al 100% e l'HTML resta nell'artifact della run.
- **Generare l'SBOM anche nella run notturna**: scartata. Lì nessuno lo consuma; la run notturna
  continua a giudicare audit e licenze.
  *(Ribaltata il 2026-12-22: la run notturna conserva i propri SBOM come **nightly evidence**
  (`CONTEXT.md`) per 90 giorni. Ancora nessuno li consuma, e né il CRA né la CI ATOM fissano una
  scadenza per un SBOM; sono conservati come prova datata di ciò che è stato controllato, al costo
  di uno step. Vedi ADR 0007.)*
- **Il lato GitLab della CI ATOM (Generic package registry e GitLab Release)**: non applicabile.
  Questo repository vive solo su GitHub.
- **Reporter JUnit in `vite.config.js`**: scartata. Ogni run locale scriverebbe un report che
  nessuno legge.

## Conseguenze

- Ogni versione pubblicata mostra, nella sua Release, l'SBOM runtime rispetto a cui è stata
  controllata, un modo per verificare quel file e i risultati di test e coverage della run che l'ha
  pubblicata.
- Un calo di coverage o un errore di lint su `main` ora blocca il publish, come già bloccava la
  pull request.
- Un SBOM rotto emerge sulla pull request, prima di poter bloccare un rilascio.
- Se una run si ferma dopo `npm publish`, rieseguire il workflow rende pubblico il draft: il
  `gh release create` manuale dell'ADR 0007 non serve più.
- I nomi degli asset sono un contratto per chi li scarica: cambiarli richiede una nuova decisione.
- Gli artifact delle pull request scadono dopo 30 giorni; la release evidence è permanente.
- *(2026-12-22)* Con le immutable releases una Release sbagliata non si può correggere: serve una
  nuova versione, e il tag di una Release cancellata non può essere riusato.
