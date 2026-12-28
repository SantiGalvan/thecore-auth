# 7. Controlli di supply-chain

Data: 2026-12-11

## Stato

Accettata

## Contesto

thecore-auth arriva alle app host tramite npm, e nulla controllava ciò che porta con sé. Una
Runtime dependency poteva avere una vulnerabilità nota high o critical, o passare a una licenza che
un'app host non può accettare, e il maintainer lo scopriva per caso: è così che `ua-parser-js` 2.x
(AGPL-3.0-or-later) è arrivato nel pacchetto pubblicato, corretto a mano in #276 / #278. Gli
aggiornamenti delle dipendenze erano manuali e irregolari, le versioni pubblicate non avevano una
GitHub Release, e un'app host non poteva verificare dove fosse stato costruito un tarball né quali
pacchetti contenga.

La linea CI ATOM dell'azienda (Gabriele Tassoni) applica già una policy di licenze e un gate di
sicurezza, con script Ruby. Questo repository è un pacchetto Node costruito su GitHub Actions, e la
spec è #280.

Due particolarità di npm hanno condizionato l'implementazione. `npm sbom --omit=dev` scarta ogni
pacchetto raggiunto da un qualsiasi arco dev, e `npm audit --omit=dev` scarta ogni pacchetto
elencato anche in `devDependencies` insieme alle sue dipendenze transitive. Qui `axios`,
`jwt-decode`, `react-icons` e `react-router-dom` compaiono in entrambe le liste, quindi i flag
integrati coprono solo una parte di ciò che le app host installano (#281, #283).

## Decisione

1. **Ambito: solo Runtime dependencies.** Una **Runtime dependency** (`CONTEXT.md`) è qualsiasi
   pacchetto che un'app host installa a causa di thecore-auth: le dipendenze condivise (peer) e
   interne (regular) dell'ADR 0004 e tutte le loro dipendenze transitive. Le devDependencies no,
   anche quando una Runtime dependency è elencata pure tra di esse. L'audit e il controllo delle
   licenze giudicano solo le Runtime dependencies.
2. **SBOM e audit runtime, calcolati dal repository.** `npm run sbom:runtime`
   (`scripts/runtimeSbom.js`) filtra l'intero `npm sbom` CycloneDX ai pacchetti raggiungibili da
   `dependencies` + `peerDependencies`. `npm run audit:runtime` (`scripts/runtimeAudit.js`) esegue
   `npm audit --json` sull'albero completo e tiene gli advisory high e critical dei pacchetti di
   quell'SBOM. Nessuno dei due usa `--omit=dev` (vedi Contesto).
   *(Modificata il 2026-12-15, #379: l'audit tiene gli advisory di qualsiasi severità, a meno che
   non li copra uno statement valido di `vex.cdx.json`; vedi ADR 0011.)*
3. **Solo report sulle pull request, bloccante in publish e nel nightly.**
   - `.github/workflows/supply-chain-report.yml` esegue audit e controllo licenze su ogni PR verso
     `main` con `continue-on-error` e scrive l'esito nel job summary; il check della PR resta
     verde.
   - `.github/workflows/publish.yml` genera l'SBOM runtime, poi esegue su di esso audit e controllo
     licenze prima di test, build e `npm publish`: un fallimento lascia npm intatto.
   - `.github/workflows/nightly-supply-chain.yml` esegue entrambi i controlli su `main` ogni notte
     (e su dispatch manuale). In caso di fallimento apre una issue con etichetta `supply-chain`, o
     commenta la più vecchia già aperta invece di aprirne un'altra; quando torna verde la chiude.
     *(Modificata il 2026-12-22: la run notturna giudica due insiemi di versioni, il lockfile e la
     **fresh resolution** (`CONTEXT.md`), perché le app host risolvono i nostri range e non vedono
     mai il nostro lockfile. Inoltre genera e verifica l'SBOM di entrambi, e conserva SBOM e report
     per 90 giorni come **nightly evidence**, anche quando è rossa. Qualsiasi fallimento finisce
     nella stessa issue, assegnata al maintainer; l'email di fallimento è la notifica di GitHub
     stesso, senza alcun secret SMTP. La fresh resolution non fa da gate al publish: un problema a
     monte non deve trattenere una release di sicurezza urgente.)*
     *(Modificata il 2026-12-23, #498: la run notturna esegue l'audit anche su un terzo insieme di
     versioni, i **floor** (`CONTEXT.md`) delle dipendenze condivise, con le loro dipendenze
     transitive alle versioni più recenti ammesse. Un advisory può colpire un floor e nessuno degli
     altri due insiemi, e nulla diceva che il floor doveva salire (ADR 0004). Solo audit: le licenze
     sono già giudicate sugli altri insiemi. Come la fresh resolution, i floor non fanno da gate al
     publish. Per ogni insieme, l'audit nomina la dipendenza di `package.json` che porta un pacchetto
     transitivo vulnerabile.)*
4. **Policy di licenze in JSON, modellata sulle regole della CI ATOM.** Le regole sono copiate, gli
   script Ruby no: `scripts/licenceCheck.js` (`npm run licence-check`) è uno script Node testato
   con vitest come CLI. Legge l'SBOM runtime e `licence-policy.json`:
   - `allowed`: gli identificatori SPDX accettati, solo licenze permissive (MIT, ISC, BSD,
     Apache-2.0 e simili; la lista sta nel file), sufficienti perché l'albero runtime passi senza
     eccezioni fin dal primo giorno;
   - **deny by default**: una licenza non consentita e non validamente in eccezione fallisce, così
     come un pacchetto senza licenza dichiarata;
   - `never_excepted`: `GPL-*`, `AGPL-*`, `SSPL-*`, `BUSL-*`, che nessuna eccezione può consentire;
     un'eccezione che ne nomina una rende la policy non valida;
   - `exceptions`: pacchetto, range semver opzionale, licenza, `note` obbligatoria e data
     `expires`. Un'eccezione scaduta fa fallire il controllo; una senza nota o senza scadenza rende
     la policy non valida.
   - Espressioni SPDX: `OR` passa quando passa una qualsiasi alternativa, `AND` quando passano
     tutti i termini, `WITH` è giudicato sulla licenza base, le parentesi sono supportate.
   - Exit code: 0 conforme, 1 violazioni (ciascuna indicata con pacchetto, versione, licenza e
     motivo), 2 policy non valida, 3 SBOM illeggibile. Il controllo è bloccante fin dal primo
     giorno.
5. **Dependabot.** `.github/dependabot.yml` aggiorna npm ogni lunedì in due PR raggruppate,
   `runtime` (minor + patch di produzione) e `dev` (minor + patch di sviluppo), con ogni major in
   una PR a sé, e mantiene aggiornate le GitHub Actions lo stesso giorno. Il semver-major di
   `ua-parser-js` è ignorato, così la linea AGPL 2.x non viene mai proposta.
   `docs/agents/dependabot.md` indica agli agenti che una PR minor/patch che supera test, lint e
   controllo licenze è `trivial`, e che una major, una modifica al codice necessaria o un
   fallimento sulle licenze seguono il workflow completo.
6. **GitHub Release con SBOM e provenance npm.** Il workflow di publish esegue `npm publish
   --provenance` (`id-token: write`), che lega il tarball a questo repository e a questa run; un'app
   host lo verifica con `npm audit signatures`. Poi crea la GitHub Release `vX.Y.Z` con, come
   asset, l'SBOM runtime verificato dai gate (`contents: write`). L'ADR 0008 estende gli asset
   della Release alla release evidence e verifica l'SBOM prima di `npm publish`.
   *(Modificata il 2026-12-22: la Release si crea per prima, in draft, e diventa pubblica dopo
   `npm publish`; vedi ADR 0008.)*
   *(Modificata il 2026-12-22: l'ADR 0017 sostituisce `npm publish` con `npm stage publish`, sempre
   con provenance; la Release diventa pubblica dopo che il maintainer approva la versione.)*
   *(Modificata il 2026-12-22: gli aggiornamenti delle GitHub Actions arrivano in un'unica PR
   raggruppata.)*
7. **Impostazioni manuali del repository.** Fuori dal codice, il maintainer abilita a mano nelle
   impostazioni del repository GitHub:
   - **Dependabot security updates** (Settings → Code security);
   - **CodeQL default setup** (Settings → Code security → Code scanning);
   - *(2026-12-22)* **Require actions to be pinned to a full-length commit SHA** (Settings → Actions →
     General), una volta che la decisione 8 è su `main`, controllando che CodeQL e Dependabot
     girino ancora.
8. **Action fissate tramite commit SHA** *(aggiunta il 2026-12-22)*. Ogni `uses:` nei workflow indica
   un commit SHA completo, con la versione in un commento, e un test lo impone: un tag può essere
   spostato su altro codice, e `publish.yml` detiene il token npm.
   *(Modificata il 2026-12-22: l'ADR 0017 sostituisce il token con il trusted publishing. La regola
   resta: codice spostato potrebbe usare l'identità del workflow su npm.)*

## Opzioni considerate

- **Audit e controllo licenze su ogni dipendenza, devDependencies incluse**: scartata. I risultati
  sulla toolchain di build e test (vite, eslint) bloccherebbero un pacchetto che non le distribuisce.
- **Usare `npm audit --omit=dev` e `npm sbom --omit=dev`**: scartata durante #283 e #281.
  Sull'albero di allora l'audit copriva 8 delle 27 Runtime dependencies e l'SBOM ne elencava 6 su
  27.
- **Bloccare le pull request sull'audit**: scartata. Un advisory pubblicato a monte bloccherebbe
  lavoro non correlato; lo intercettano invece la run notturna e il gate di publish.
- **Portare gli script Ruby della CI ATOM**: scartata. Aggiungerebbero un runtime Ruby a un
  repository Node; ciò che conta sono le regole, e uno script Node è testabile con la suite vitest
  esistente.
- **Avviare il controllo licenze come solo report**: scartata. L'albero runtime è già pulito dopo
  #278 e #279, quindi bloccare non costa nulla e previene una regressione fin dal primo giorno.

## Conseguenze

- Nessuna versione arriva su npm con un advisory high o critical o con una licenza fuori policy su
  una Runtime dependency; un gate che fallisce ferma il workflow di publish prima di `npm publish`.
  Dall'ADR 0011, lo ferma anche un advisory di qualsiasi severità senza uno statement VEX valido.
- Una pull request non fallisce mai a causa del report di supply-chain; il suo summary mostra il
  rischio prima del merge. Gli advisory pubblicati dopo un merge emergono la notte successiva come
  issue `supply-chain`.
- Una nuova licenza, o un'eccezione, passa da una modifica rivista di `licence-policy.json`;
  un'eccezione scade e va rivalutata. GPL, AGPL, SSPL e BUSL non possono mai entrare nell'albero
  runtime.
- Le PR Dependabot arrivano ogni lunedì; le PR minor/patch sono economiche da gestire, ma ognuna
  ha comunque una issue, una task principale Odoo e una voce di changelog.
- Ogni versione pubblicata ha una GitHub Release con il proprio SBOM runtime, e il suo tarball
  porta la provenance. La provenance richiede runner ospitati da GitHub e un `NPM_TOKEN` valido.
  *(Modificata il 2026-12-22: con l'ADR 0017 richiede il trusted publisher al posto del token.)*
- Se lo step della Release fallisce dopo `npm publish`, rieseguire il job fallisce sulla versione
  già pubblicata: la Release si crea a mano con `gh release create` e `npm run sbom:runtime`.
  Superata dall'ADR 0008, dove la Release viene creata in draft prima di `npm publish` e una
  riesecuzione la completa.
- Dependabot security updates e CodeQL dipendono dalle impostazioni del repository, non dal
  codice: sono efficaci solo dopo che il maintainer le abilita.
- `ua-parser-js` resta sulla linea 1.x (MIT) finché non viene rimosso o sostituito; questa scelta è
  tracciata fuori da questa ADR.
