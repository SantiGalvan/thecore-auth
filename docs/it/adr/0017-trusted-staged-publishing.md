# 17. Trusted publishing e staged publishing verso npm

Data: 2026-12-22

## Stato

Accettata. Ribalta l'opzione "un solo job" dell'ADR 0008 e sostituisce il token npm dell'ADR 0007.

## Contesto

`publish.yml` pubblica con `NPM_TOKEN`, un granular access token che aggira la 2FA. npm punta a
terminare il 2027-02-28 la pubblicazione diretta con questi token e li farà scadere
([GitHub changelog, 2026-12-14](https://blog.github.com/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/)).
Il token era già un punto debole: chi lo ruba può pubblicare da qualsiasi luogo, e scade al massimo
ogni 90 giorni, cosa che ha fermato il publish della 0.0.219.

npm offre due sostituti che si possono combinare. Con il
[trusted publishing](https://docs.npmjs.com/trusted-publishers) npm accetta l'identità a breve durata
che GitHub assegna a un workflow, senza alcun secret memorizzato. Con lo
[staged publishing](https://docs.npmjs.com/staged-publishing) il workflow carica una versione che
nessuno può installare finché un maintainer non la approva con la 2FA.

Con il trusted publishing, qualsiasi codice in esecuzione in un job con `id-token: write` può
richiedere quell'identità. Oggi si tratta dell'intero workflow, compresi `npm ci`, i test e la
build, che eseguono il codice delle devDependencies.

## Decisione

1. **Trusted publishing, nessun token.** Il workflow si autentica su npm solo tramite OIDC. Nessun
   token resta come fallback: npm lo userebbe in silenzio e nasconderebbe una configurazione
   sbagliata.
2. **Staged, approvata con la 2FA.** Il workflow esegue `npm stage publish` e crea una **staged
   version** (`CONTEXT.md`). Il trusted publisher non consente `npm publish`. Il maintainer approva
   su npmjs.com dopo aver confrontato versione, commit e integrity con il job summary.
3. **Tre job**, in quest'ordine:

   | Job | Cosa fa | Permessi |
   |---|---|---|
   | Build | `npm ci`, i gate dell'ADR 0008, test, build; consegna `dist/` e i file di evidence | `contents: read` |
   | Stage | Release in draft con la release evidence, poi `npm stage publish`. Non installa alcuna dipendenza e non esegue alcuno script del pacchetto | `contents: write`, `id-token: write` |
   | Release | Segna il draft come staged, attende la versione su npm, rende pubblica la Release | `contents: write` |

4. **La run attende l'approvazione per 30 minuti.** Trascorsi questi, il job di release fallisce, il
   che invia un'email al maintainer; una volta approvata la versione, "Re-run failed jobs" ripete
   solo quel job. Rende pubblica la Release solo se l'integrity su npm è quella messa in stage. Il
   workflow si può avviare anche a mano, per una versione la cui run manca o è troppo vecchia per
   essere rieseguita.
5. **Solo `main`.** npm riconosce il workflow dal nome del file, non dal branch. Il job di stage gira
   nell'environment `npm` di GitHub, che accetta solo `main`, e il trusted publisher indica
   quell'environment.
6. **Una run non tocca mai un draft segnato come staged.** Un workflow non può chiedere a npm le
   staged version: può farlo solo un maintainer autenticato. È il segno sul draft a informare le run:
   un commento HTML nelle sue note, `<!-- staged-integrity: sha512-… -->`, così che una run
   successiva possa anche confrontare l'integrity su npm con quella messa in stage. Questa tabella
   sostituisce quella dell'ADR 0008:

   | Versione su npm | Release `vX.Y.Z` | Cosa fa la run |
   |---|---|---|
   | no | nessuna | Percorso normale: draft, stage, attesa, rende pubblica |
   | no | draft, non segnato | Cancella il draft e lo ricrea, poi come sopra |
   | no | draft, segnato come staged | Nulla, e la run termina verde: la versione attende l'approvazione |
   | no | pubblica | Fallisce: quella Release non può contenere l'evidence di questa run |
   | sì | draft con tutti e sette gli asset caricati | Rende pubblico quel draft, a meno che il suo segno abbia un'altra integrity: in tal caso fallisce |
   | sì | draft, incompleto | Fallisce ed elenca cosa manca; decide il maintainer |
   | sì | pubblica | Nulla, e la run termina verde |
   | sì | nessuna | Crea la Release con l'evidence di questa run |

   Per rinunciare a una staged version, il maintainer la rifiuta su npm e ne cancella il draft.
7. **Pubblicazione manuale solo in emergenza.** Se GitHub o il trusted publishing non sono
   disponibili e una correzione di sicurezza urgente non può aspettare, il maintainer pubblica dalla
   propria macchina con la 2FA. Quella versione non ha provenance; il workflow ne crea poi la Release
   (ultima riga della tabella).
8. **Chiusura della vecchia strada.** Dopo la prima versione pubblicata in questo modo, il maintainer
   revoca il token npm, cancella il secret `NPM_TOKEN` e imposta sul pacchetto "Require two-factor
   authentication and disallow tokens".

## Opzioni considerate

- **Pubblicazione diretta con il trusted publishing**: scartata. Chi ottiene le credenziali GitHub
  del maintainer potrebbe pubblicare a tutte le app host in una volta sola.
- **Pubblicazione diretta con un reviewer obbligatorio sull'environment di GitHub**: scartata. Le
  stesse credenziali rubate possono dare quell'approvazione.
- **Staged publishing con un token**: scartata. Mantiene un secret da proteggere e rinnovare.
- **Un solo job, come deciso dall'ADR 0008**: ora scartata. La sua ragione era la semplicità, quando
  l'unico secret veniva passato a un solo step. L'identità OIDC è disponibile all'intero job, quindi
  il codice delle devDependencies deve girare in un altro.
- **Una riesecuzione manuale per rendere pubblica ogni Release**: scartata come percorso normale.
  Dimenticata una volta, lascia una versione su npm senza la sua evidence pubblica.
- **Nessuna pubblicazione manuale**: scartata. Una vulnerabilità nota lasciata aperta è peggio di una
  versione senza provenance.

## Conseguenze

- Un rilascio richiede il maintainer due volte: il version bump e l'approvazione. Un account GitHub
  rubato, da solo, non raggiunge più le app host.
- Non c'è alcun secret npm da rinnovare ogni 90 giorni.
- Una devDependency compromessa non può più pubblicare da sola, ma può ancora alterare `dist/` nel
  job di build. L'approvazione non lo rileva; la difesa restano il lockfile, le action fissate e
  Dependabot.
- Una run che si ferma tra lo stage e la marcatura del draft lascia un draft non segnato. La run
  successiva lo ricrea e npm rifiuta la versione duplicata: il maintainer rifiuta la staged version
  e riesegue.
- Un nuovo trusted publisher scade dopo 2 giorni senza un publish riuscito, e npm non lo verifica al
  salvataggio. Lo si crea il giorno di un rilascio, e quel rilascio si approva subito.
- Una linea di manutenzione pubblicata dal proprio branch avrà bisogno di quel branch
  nell'environment `npm`.
- npm manda un'email al maintainer quando una versione viene messa in stage, con la versione, lo
  shasum e un link alla run (visto con la 0.0.240; npm non lo documenta). Un'email per una versione
  che nessuno ha chiesto significa che qualcun altro ha avviato il workflow: quella versione non si
  approva.
- npm non documenta se una staged version scada, né se un numero di versione rifiutato possa essere
  messo di nuovo in stage. L'email non parla di scadenza. Le risposte vengono registrate qui quando un
  rilascio le mostra.
