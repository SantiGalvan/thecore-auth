# 9. Public API e contratto semver

Data: 2026-12-15

## Stato

Accettata

## Contesto

thecore-auth è pubblicato come `0.0.x` fin dalla prima release: secondo semver ogni versione
`0.0.x` può rompere qualsiasi cosa, e nulla diceva su quali parti del pacchetto le host app
potessero fare affidamento. I downstream product dell'azienda (SPOT-AUTH, poi MyTask Planner,
MyTask Manutentore, MyReservation, MyTrack) usano la maggior parte di ciò che `src/index.js`
esporta, inclusi i re-export di `react-router-dom`, `axios`, `ReactDOM`, i componenti SPOT RFID e
MyTask e lo sperimentale `SmartLogin`.

Il Cyber Resilience Act (ADR 0010) richiede aggiornamenti di sicurezza che un prodotto downstream
possa installare senza rotture. La versione 1.0.0 è il punto da cui il pacchetto inizia a
prometterlo. Il maintainer vuole poche major e inizialmente ha chiesto di fare le rimozioni nelle
versioni minor; le host app dipendono dal pacchetto con il range caret predefinito di npm
(`^1.2.0`), che installa automaticamente ogni nuova minor, quindi una rimozione in una minor
romperebbe un prodotto downstream al suo successivo `npm install` senza che nessuno abbia scelto di
aggiornare.

## Decisione

1. **Public API** (`CONTEXT.md`): ogni export dell'entry del pacchetto, re-export inclusi, le
   chiavi di `config.json`, le variabili CSS e il comando `setup-deploy`. Nulla di ciò che è
   esportato oggi viene escluso o rimosso prima della 1.0.0.
2. **Semver dalla 1.0.0** *(dalla 0.1.0, vedi la decisione 6)*. Una patch corregge senza cambiare la Public API; una minor le aggiunge
   qualcosa; solo una major rimuove o cambia qualcosa al suo interno.
   *(Modificata il 2026-12-23, #497: alzare il floor di una dipendenza condivisa restando nella
   stessa major (ADR 0004) è una minor, annunciata nelle release notes. Il codice dell'app host non
   cambia, ma un'app che fissa una versione più vecchia riceve un ERESOLVE all'installazione.
   Aspettare una major pianificata tratterrebbe le correzioni di sicurezza. Passare a un'altra major
   di una dipendenza condivisa resta una major.)*
3. **Deprecazione prima della rimozione.** Una parte della Public API viene deprecata in una minor:
   documentata in README, `DOCUMENTATION_IT.md`, `DOCUMENTATION_ES.md` e nelle release notes e,
   quando viene usata, emette un solo `console.warn` che indica la sostituzione e la major che la
   rimuove.
   *(Eccezione, 2026-12-28, #537: `accessibleLogin` è annunciata solo nella documentazione; il motivo è
   nell'ADR 0018, punto 10.)*
4. **Rimozioni raggruppate in major pianificate**: al massimo una major all'anno, annunciata nelle
   release notes della minor che depreca ciò che verrà rimosso.
5. **Tre script di bump**: `npm run increment-version` (patch, invariato),
   `npm run increment-version:minor` e `npm run increment-version:major`, che chiede una conferma
   `y/n` in console prima di eseguire `npm version major` e fare il push.
6. *(Aggiunta il 2026-12-28, #539)* **Semver dalla 0.1.0.** La versione successiva alla 0.0.242 è la
   0.1.0, e le regole qui sopra valgono da lì: nulla nella Public API viene rimosso o cambiato prima
   della 1.0.0.
   - Una **patch** è una correzione, di sicurezza compresa, oppure una release di sola documentazione o
     di soli strumenti interni.
   - Una **minor** aggiunge alla Public API, ne depreca una parte, cambia in modo visibile un aspetto o
     un comportamento di default, oppure alza un floor (`CONTEXT.md`). Una release con entrambi i tipi
     di modifica è una minor.
   - Solo l'ultima versione 0.x riceve correzioni: una minor più vecchia si aggiorna a quella.
   - A ogni bump l'agente propone il tipo con le sue motivazioni, e il maintainer lo valuta prima del
     bump. Una major la decide solo il maintainer, su consiglio dell'agente.

## Opzioni considerate

- **Rimozioni nelle versioni minor, per tenere bassa la major**: scartata. Con i range `^` una
  rimozione raggiunge ogni prodotto downstream al suo successivo install e lo rompe in produzione;
  chiedere a ogni host app di fissare la versione con `~` si affida alla memoria di ciascuna e
  frenerebbe anche le correzioni di sicurezza rilasciate come minor.
- **Una Public API più ristretta** (escludendo `SmartLogin`, i re-export del router, `axios`,
  `ReactDOM`, i componenti SPOT RFID e MyTask): scartata. I prodotti dell'azienda li usano; l'obiettivo
  è rendere sicuro ciò che è esportato, non smettere di promettere.
- **Rimozione nella major successiva ogni volta che serve**: scartata a favore di major
  raggruppate, così il numero di major si muove lentamente.
- **Aggiunte come patch 0.0.x fino alla 1.0.0** *(2026-12-28)*: scartata. Il numero non distingueva una
  correzione da una nuova funzionalità, e `^0.0.242` corrisponde a quella sola versione, quindi nessuna
  correzione arrivava da sé a una host app. `^0.1.0` installa ogni patch 0.1.x e lascia alla host app la
  minor successiva.
- **Correzioni anche per la minor 0.x precedente** *(2026-12-28)*: scartata. Le minor non rompono,
  quindi aggiornare è sicuro, e a ogni correzione andrebbe pubblicato un secondo branch.
- **Un unico script `release -- <type>` con conferma per ogni tipo**: scartata dal maintainer; solo
  la major richiede una conferma.

## Conseguenze

- Dalla 0.1.0 una host app può adottare qualsiasi minor o patch senza cambiare il proprio codice.
- Ogni chiave o export deprecato continua a funzionare, con un solo warning, fino a una major
  pianificata.
- `react-router-dom` è re-exportato per intero, quindi una major del router è una major di
  thecore-auth.
- La procedura di bump in `docs/agents/release-tracking.md` deve indicare quale script eseguire.
