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
2. **Nessun SBOM verificato, nessuna pubblicazione.** `npm run sbom:verify`
   (`scripts/sbomVerify.js`, testato con vitest come CLI, come `licenceCheck.js`) controlla che
   l'SBOM esista e non sia vuoto, che il suo `.sha256` corrisponda, che `bomFormat` sia
   `CycloneDX` e che `metadata.component` indichi `thecore-auth` alla versione di `package.json`.
   Un fallimento ferma il workflow prima di `npm publish`.
3. **Il publish esegue i gate delle pull request.** `publish.yml` resta un unico job, con gli step
   in quest'ordine: SBOM runtime e `.sha256` → `sbom:verify` → audit runtime → controllo licenze →
   `npm run lint` → `npm run test:coverage` con il reporter JUnit → build → `npm publish` → GitHub
   Release con la release evidence. L'ordine degli step è il gate.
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
5. **Evidence su ogni pull request.** `test.yml` carica un artifact `test-reports` (JUnit XML, HTML
   della coverage e `coverage-summary.json`) e scrive i conteggi dei test e la coverage nel job
   summary con uno step proprio. `supply-chain-report.yml` genera l'SBOM runtime e il suo
   `.sha256`, esegue `sbom:verify` e carica un artifact `sbom`. Gli artifact delle run sono
   conservati 30 giorni.
6. **JUnit solo in CI.** I workflow aggiungono il reporter JUnit da riga di comando
   (`--reporter=default --reporter=junit --outputFile.junit=reports/junit.xml`); un `npm test`
   locale non scrive alcun report. `json-summary` entra tra i reporter della coverage in
   `vite.config.js`, dato che finisce nella cartella ignorata `coverage/`.

## Opzioni considerate

- **Dividere `publish.yml` in job concatenati con `needs`, come fa la CI ATOM**: scartata. La
  pipeline dura pochi minuti; in un solo job l'ordine degli step già condiziona il publish e i file
  restano su disco, senza passaggi di artifact che possano fallire.
- **Un'action di terze parti per i report dei test (es. `dorny/test-reporter`)**: scartata.
  Aggiungerebbe una dipendenza di terze parti alla pipeline mentre l'ADR 0007 le sta riducendo; un
  job summary scritto dal workflow stesso fornisce i conteggi.
- **Allegare l'HTML della coverage alla Release**: scartata. È una cartella, non un file; il JSON di
  riepilogo prova il gate al 100% e l'HTML resta nell'artifact della run.
- **Generare l'SBOM anche nella run notturna**: scartata. Lì nessuno lo consuma; la run notturna
  continua a giudicare audit e licenze.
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
- Se lo step della Release fallisce dopo `npm publish`, rieseguire il workflow la crea: il
  `gh release create` manuale dell'ADR 0007 non serve più.
- I nomi degli asset sono un contratto per chi li scarica: cambiarli richiede una nuova decisione.
- Gli artifact delle pull request scadono dopo 30 giorni; la release evidence è permanente.
