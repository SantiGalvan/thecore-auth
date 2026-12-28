# 18. Il login accessibile è opt-in, tramite config.json

Data: 2026-12-22

## Stato

Accettata

## Contesto

Una design review di `Login` ha rilevato che il suo aspetto di default non raggiunge il livello
WCAG AA né è adeguato all'uso sui terminali palmari: il testo bianco sull'arancione primario
(`#f56907`) ha un contrasto di 3.04:1 dove serve 4.5:1, il bordo degli input 1.47:1 dove serve 3:1,
input e pulsante sono alti 35-40px e non c'è modo di controllare una password digitata.

Questi valori sono i default delle variabili CSS del pacchetto, che sono public API (ADR 0009). Una
ricerca del 2026-12-22 sul default branch dei repository aziendali di front-end e di installazione non
ne ha trovato nessuno che sovrascriva il colore primario o applichi stili alla pagina di login: un
nuovo default cambierebbe ogni prodotto downstream al suo aggiornamento successivo, senza che nessuno
lo abbia scelto. I front-end RFID e l'app di inventario impostano però `--padding-input` (6-8px), usata
anche dagli input del login.

La review ha trovato anche difetti che non riguardano l'aspetto, come contenuto tagliato sugli
schermi piccoli e nessun messaggio quando il server non è raggiungibile.

## Decisione

1. **I difetti vengono corretti per tutte le app host**; il nuovo aspetto è opt-in.
2. **Nuova chiave opzionale di `config.json` `accessibleLogin`**, `false` di default. Quando è `true`,
   `Login` usa un contrasto più forte e controlli più grandi, e può mostrare un controllo per rivelare
   la password (punto 6). Come ogni altra chiave, una config del dispositivo può impostarla per un
   singolo dispositivo (ADR 0006).
3. **I colori del brand restano.** Il pulsante mantiene il testo bianco su `#f56907` (3.04:1), e la
   versione e il pulsante per ritentare l'autologin mantengono il colore primario, quindi questi testi
   restano sotto il livello WCAG AA anche con l'opzione attiva. Il contrasto più forte riguarda il
   bordo degli input e il segnaposto. Deciso dal maintainer il 2026-12-28 dopo aver visto le
   alternative sulla pagina.
4. **Le variabili CSS dell'app host prevalgono.** Un valore che l'app host imposta per una variabile
   della pagina di login si applica anche con `accessibleLogin` attivo.
5. **La password parte nascosta** e viene nascosta di nuovo a ogni submit. Il controllo esiste solo
   con l'opzione attiva, perché sui terminali condivisi rende più facile leggere una password
   sbirciando da sopra la spalla.
6. **Nuova chiave opzionale di `config.json` `passwordReveal`**, letta solo con `accessibleLogin`
   attivo. Deciso dal maintainer il 2026-12-28.
   - `"timed"`, il default quando la chiave è assente: la password viene nascosta di nuovo 10 secondi
     dopo la pressione che l'ha mostrata. La durata è fissa e la digitazione non la fa ripartire.
   - `"toggle"`: la password resta visibile finché l'utente non la nasconde.
   - `"never"`: il controllo non esiste.
   - Qualsiasi altro valore, `""` e `null` compresi, vale come `"never"` e registra un warning nel log,
     così un errore nella config porta al caso più sicuro.
   - Con `"timed"` e `"toggle"`, una seconda pressione nasconde subito la password, e lo stesso fa il
     passaggio della pagina in background: un dispositivo in standby può sospendere il timer e
     riattivarsi nelle mani di qualcun altro.
7. **`Login` è l'unica pagina di login; `SmartLogin` viene unita a essa.** Deciso dal maintainer il
   2026-12-28.
   - `Login` eredita da `SmartLogin` le opzioni visive come prop: `backgroundSrc`,
     `backgroundOpacity`, `backgroundColor`, `cardVariant` (`"solid"` o `"glass"`), `cardPosition`,
     `logoPosition`, `showDivider` e `animateEntrance`. I loro default mantengono l'aspetto di oggi,
     e l'animazione di ingresso non parte mai con `prefers-reduced-motion`.
   - `PackageRoutes` riceve una prop `loginProps`, che passa a `Login`: senza di essa, le app host
     sulle route di default non potrebbero raggiungere queste opzioni.
   - `SmartLogin` diventa un adapter deprecato sopra `Login` e viene rimossa nella 1.0.0 (ADR 0009,
     punto 3). Traduce i vecchi nomi delle prop, tratta `cardVariant="minimal"` come `"solid"` e
     mantiene la sua animazione di ingresso attiva di default. Cambiano tre comportamenti: esegue
     l'autologin, il suo controllo per mostrare la password segue `accessibleLogin` e
     `passwordReveal`, e `overrideStyle` sostituisce le classi di default invece di aggiungersi.
8. **Il loader viene annunciato ed è in italiano per tutti**: il suo testo di default diventa
   "Caricamento...", e riceve `role="status"`. Il suo overlay più scuro, che dà al testo un contrasto
   sufficiente, arriva solo con `accessibleLogin` attivo, mentre la pagina di login è aperta.

L'attivazione dell'opzione di default non viene decisa qui; sarebbe una decisione a parte.

## Opzioni considerate

- **Cambiare i default per tutti**: scartata. Corregge tutte le installazioni in una volta, ma cambia
  l'aspetto di ogni prodotto downstream con un aggiornamento ordinario.
- **Una prop su `LoginFormProvider`**: scartata. Ogni app host avrebbe bisogno di una modifica al
  codice e di una release, e un singolo dispositivo non potrebbe attivarla.
- **Solo documentazione**, con ogni app host che imposta le variabili CSS: scartata. Oggi nessuna app
  host imposta i colori, e le variabili non possono aggiungere il controllo per mostrare la password.
- **Testo quasi nero sull'arancione del brand (`#111827` su `#f56907`, 5.83:1)**: realizzata e
  scartata dal maintainer perché stona con il brand.
- **Testo bianco su un arancione più scuro (`#c2410c`, 5.18:1)**: realizzata e scartata dal
  maintainer per lo stesso motivo.
- **Testo bianco su `#c85000`**: scartata. Con 4.56:1 passa a malapena.
- **Testo bianco in grassetto a 20px sull'arancione del brand**: scartata. Con 3.04:1 supera a
  malapena la soglia per il testo grande.
- **`passwordReveal` con `"toggle"` come default**: scartata. Una password lasciata visibile resta
  leggibile finché qualcuno non la nasconde.
- **Una durata configurabile**: scartata. È una chiave in più da validare e supportare, e un valore
  alto è `"toggle"` sotto un altro nome.
- **Far ripartire i 10 secondi a ogni tasto premuto**: scartata. La password resterebbe leggibile per
  tutto il tempo in cui l'utente digita.
- **Rendere `SmartLogin` la pagina di default**: scartata. Ha propri difetti di layout e non supporta
  l'autologin.
- **Mantenere entrambe le pagine su un form condiviso**: scartata. Due pagine da testare e
  documentare, per opzioni che stanno in una sola.
- **Rimuovere subito `SmartLogin`**: scartata. L'ADR 0009 non rimuove nulla prima della 1.0.0, e il
  pacchetto è pubblico su npm, quindi un'app host esterna all'azienda potrebbe importarla.
- **Mantenere il vecchio comportamento dentro l'adapter `SmartLogin`**: scartata. Manterrebbe il form
  duplicato, e una password mostrata senza limite di tempo.
- **Le opzioni visive in `config.json`**: scartata. Appartengono al codice dell'app host, e l'URL
  dello sfondo potrebbe essere cambiato su un'installazione senza una release.
- **Mantenere `cardVariant="minimal"`**: scartata. Senza la card, le label possono diventare
  illeggibili su uno sfondo scuro o fotografico.
- **Un overlay del loader più scuro per tutti**: scartata per lo stesso motivo dei nuovi default sulla
  pagina.

## Conseguenze

- Le installazioni che non impostano la chiave mantengono il contrasto e le dimensioni dei controlli
  di oggi.
- `accessibleLogin` e `passwordReveal` diventano public API: dalla 1.0.0 solo una major può
  rimuoverle.
- Un'app host che imposta `--padding-input` mantiene il proprio padding degli input anche con l'opzione
  attiva, quindi i suoi input raggiungono la dimensione maggiore solo se toglie quella sovrascrittura.
- Con l'opzione attiva, `Login` non raggiunge pienamente il livello WCAG AA. Un'app host che lo
  richiede imposta `--color-primary` e `--color-primary-hover` più scuri.
- Con `"timed"`, chi digita lentamente può vedere la password nascondersi mentre sta ancora
  digitando, e preme di nuovo il controllo.
- `Login` ha due aspetti da testare e documentare, più le sue opzioni visive.
- Una ricerca del 2026-12-28 su ogni branch dei 120 repository aziendali con codice web, tra i 203
  visibili al maintainer, non ha trovato alcun uso di `SmartLogin`.
- SPOT-AUTH ha un test che cerca `#smart-login-page` nel CSS del bundle: dovrà cercare `#login-page`
  quando SPOT-AUTH si aggiornerà alla versione che rilascia l'unione.
- Un'app host che mostra il testo di default del loader lo vede cambiare da "Loading..." a
  "Caricamento...".
