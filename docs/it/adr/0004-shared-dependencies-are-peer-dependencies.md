# 4. Le dipendenze condivise sono peer dependencies

Data: 2026-12-09

## Stato

Accettata

## Contesto

thecore-auth dichiarava `react` e `react-dom` come peer dependencies. Ogni altro package che usa
era una dipendenza normale, `react-router-dom` incluso. Il README diceva alle app host che non
avevano bisogno di installare `react-router-dom`, e il package riesportava solo 11 simboli del
router.

Un'app che aveva bisogno di un altro simbolo del router (`Navigate`, `useSearchParams`)
aggiungeva quindi il proprio `react-router-dom`. Nulla manteneva quella copia sulla stessa major
di quella del package. Con due copie esistono due contesti Router: un `useNavigate` nell'app non
vede il `<BrowserRouter>` del package, o viceversa, e l'app fallisce a runtime ("useNavigate() may
be used only in the context of a <Router>").

La questione è nata da MyReservation (Odoo MyDeli #6805). L'agente di quell'app host ha segnalato
come problema i propri package del router e delle icone, ed era in corso un'indagine sulla
dimensione del build.

## Decisione

1. **Il criterio.** Una dipendenza è **condivisa** (shared) quando porta un contesto React o uno
   stato che deve essere unico nell'app host e in thecore-auth. Ogni altra dipendenza è
   **interna** (internal).
2. **Le dipendenze condivise sono peer dependencies**: `react`, `react-dom` e ora
   `react-router-dom` (`^7.1.3`, la versione minima che un'app host può usare). Restano in
   `devDependencies` per i test e per l'app demo, a una versione dentro il range della peer che può
   essere più alta del suo floor (#310).
   *(Modificata il 2026-12-23, #497: il floor di una dipendenza condivisa è la versione più bassa
   della major supportata senza advisory noti, di qualunque gravità, e sale quando ne esce uno nuovo.
   Il floor di `react-router-dom` diventa `^7.18.5`; `react` e `react-dom` restano a `^19.0.0`, che
   non ne ha. Questo sostituisce la scelta fatta nella 0.0.226 di mantenere `^7.1.3` perché nessuna
   app host dovesse aggiornare: npm aggiorna il router da solo, a meno che l'app host non fissi una
   versione più vecchia. L'ADR 0009 dice quale versione può alzare un floor.)*
   *(Modificata il 2026-12-23, #498: la run notturna esegue l'audit dei floor (ADR 0007). Quando la
   major supportata ha una versione che corregge l'advisory, il floor sale; uno statement VEX
   (ADR 0011) serve per un advisory senza una versione del genere e che non tocca thecore-auth.
   L'intera API del router è riesportata, quindi un'app host può usare la parte vulnerabile anche
   quando thecore-auth non la usa. Nessuno script distingue i due casi: la regola è per chi scrive lo
   statement. I floor di `react` e `react-dom` salgono insieme: ogni `react-dom` chiede la propria
   versione di `react`.)*
3. **L'intera API del router viene riesportata** dall'entry point del package
   (`export * from 'react-router-dom'`). Le app host importano il router dal package e non
   dichiarano `react-router-dom` da sole.
4. **Le dipendenze interne restano dipendenze normali**, per esempio `react-icons`. Un'app host
   che ne usa una a sua volta la dichiara da sé alla stessa major, e npm installa una sola copia.
5. La sezione del README "Shared and internal dependencies" elenca ogni dipendenza con il suo tipo
   e ciò che deve fare l'app host, più un blocco che gli agenti delle app host possono incollare
   nelle proprie istruzioni.

## Opzioni considerate

- **Mantenere `react-router-dom` come dipendenza normale e documentare solo la regola**: scartata.
  Una major diversa produce comunque due contesti Router, in modo silenzioso.
- **Riesportare solo i simboli del router oggi mancanti** (`Navigate`, `useSearchParams`):
  scartata. L'elenco diventa obsoleto a ogni nuova esigenza, e l'app ricade sul proprio import.
- **Rendere peer ogni dipendenza** (`react-icons`, `axios`, …): scartata. Non portano alcun
  contesto, quindi una seconda copia costa solo peso, e ogni app host dovrebbe installarle.

## Conseguenze

- Una sola copia del router per app host; un'app host su un'altra major fallisce a
  `npm install` (ERESOLVE) invece che a runtime.
- npm ≥ 7 installa automaticamente le peer, quindi le app host che non hanno mai dichiarato
  `react-router-dom` non vedono alcun cambiamento.
- L'API pubblica del router diventa parte dell'API pubblica del package. Una major del router è
  già una breaking change attraverso il range della peer, quindi questo non aggiunge un nuovo tipo
  di rottura.
- Con `export *`, un export locale di thecore-auth con lo stesso nome di un export del router
  oscura in silenzio quello del router (i moduli ES non danno alcun errore). `src/index.test.js`
  confronta gli export propri del package con gli export a runtime di `react-router-dom` e fallisce
  a ogni collisione, chiedendo di rinominare il nuovo export.
- Una dipendenza futura viene classificata con il criterio sopra prima di essere aggiunta.
