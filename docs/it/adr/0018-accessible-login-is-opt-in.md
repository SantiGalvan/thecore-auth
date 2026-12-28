# 18. Il login accessibile è opt-in fino alla 1.0.0, tramite config.json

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
   - `"never"`, il default quando la chiave è assente: il controllo non esiste. Cambiato dal
     maintainer lo stesso giorno, prima che la chiave fosse mai pubblicata: il default era `"timed"`,
     ma con il punto 10 il controllo sarebbe comparso alla 1.0.0 su ogni installazione, terminali
     condivisi compresi.
   - `"timed"`: la password viene nascosta di nuovo 10 secondi dopo la pressione che l'ha mostrata.
     La durata è fissa e la digitazione non la fa ripartire.
   - `"toggle"`: la password resta visibile finché l'utente non la nasconde.
   - Qualsiasi altro valore, `""` e `null` compresi, vale come `"never"` e registra un warning nel log,
     così un errore nella config porta al caso più sicuro.
   - Con `"timed"` e `"toggle"`, una seconda pressione nasconde subito la password, e lo stesso fa il
     passaggio della pagina in background: un dispositivo in standby può sospendere il timer e
     riattivarsi nelle mani di qualcun altro.
7. **`Login` è l'unica pagina di login; `SmartLogin` viene unita a essa.** Deciso dal maintainer il
   2026-12-28.
   - `Login` eredita da `SmartLogin` le opzioni visive come prop: `backgroundSrc`,
     `backgroundOpacity`, `backgroundColor`, `cardVariant` (`"solid"` o `"glass"`), `cardPosition`,
     `logoPosition`, `showDivider` (nuova: `SmartLogin` disegna sempre il divisore) e
     `animateEntrance`. I loro default mantengono l'aspetto di oggi. `logoPosition` si applica solo
     agli schermi larghi, perché su quelli stretti il logo è sempre in alto, e l'animazione di
     ingresso non parte mai con `prefers-reduced-motion`.
   - `PackageRoutes` riceve una prop `loginProps`, che passa a `Login`: senza di essa, le app host
     sulle route di default non potrebbero raggiungere queste opzioni.
   - `SmartLogin` diventa un adapter deprecato sopra `Login`: registra un solo `console.warn` per
     ogni caricamento della pagina e viene rimosso nella 1.0.0 (ADR 0009, punto 3). Traduce i vecchi
     nomi delle prop, e mantiene il suo divisore e la sua animazione di ingresso attivi di default.
   - Per il resto `SmartLogin` si comporta come `Login`, quindi per un'app host che lo usa cambia
     questo:
     - esegue l'autologin;
     - il suo controllo per mostrare la password esiste solo con `accessibleLogin` attivo e segue
       `passwordReveal`; `showPasswordToggle={false}` lo rimuove ancora;
     - `overrideStyle` sostituisce sempre le classi di default, e la sua chiave `container` si
       applica;
     - `cardVariant="minimal"` ha l'aspetto di `"solid"`;
     - il browser blocca un submit con campi vuoti o non validi;
     - il pulsante di submit non mostra lo spinner: il loader copre già il form;
     - gli id della pagina e dei suoi campi diventano quelli di `Login`.
8. **Il loader viene annunciato ed è in italiano per tutti**, in quanto difetto (punto 1): il testo di
   default di `Loading` e `LoadingComponent` diventa "Caricamento...", come gli altri testi di
   default, ed entrambi ricevono `role="status"`. L'overlay più scuro di `Loading`, che dà al testo un
   contrasto sufficiente, riguarda l'aspetto: arriva solo con `accessibleLogin` attivo, mentre la
   pagina di login è aperta.
   Anche `Loader`, la schermata di caricamento con un logo, viene annunciato per tutti: riceve
   `role="status"` e un testo "Caricamento..." solo per gli screen reader; il testo, non il ruolo, viene
   omesso quando l'app host ne sostituisce il contenuto con `NewLogoLoader`. Sempre per tutti, con la
   preferenza di riduzione delle animazioni attiva, l'anello di `Loader` e `LogoLoader` resta fermo e il
   logo pulsa lentamente.

9. **La schermata di caricamento mostra il logo della pagina di login per tutti** sulle rotte del
   pacchetto: login, autologin e ogni caricamento dell'app host. Deciso dal maintainer il 2026-12-28.
   È un'eccezione esplicita al punto 1, che mantiene opt-in i cambi di aspetto: il logo è già quello
   dell'app host (`logoImg`), quindi la schermata si accorda con la pagina attorno senza dover passare
   nulla, e un opt-in avrebbe lasciato la maggior parte dei prodotti con il vecchio spinner.
   - Sostituisce completamente lo spinner: le loading props, pensate per lo spinner, vengono
     ignorate, testi compresi. Un testo fisso si può passare in `loaderProps`.
   - Ha l'aspetto del loader di MyTask Planner: il logo riempie l'anello. I suoi colori vengono
     dall'icona del pacchetto, sfumature tenui di arancione su bianco, così che l'icona risalti,
     e un anello arancione chiaro. `Loader` usato direttamente mantiene i suoi blu, su cui MyTask Planner fa
     affidamento.
   - `loaderProps` di `PackageRoutes` cambia gradienti, colore dell'anello e testo. Un'app host che vuole un'altra schermata di
     caricamento, vecchio spinner compreso, passa il proprio componente di caricamento, che prevale
     sempre.
   - Le rotte dell'app host mantengono lo spinner, perché lì il pacchetto non conosce il logo.

10. **Dalla 1.0.0 il login accessibile è l'unico aspetto della pagina di login, sempre attivo.** Deciso
    dal maintainer il 2026-12-28.
    - `accessibleLogin` esce da `config.json`. Una chiave lasciata lì viene ignorata in silenzio, come
      qualsiasi chiave sconosciuta: `false` non ripristina il vecchio aspetto. Le variabili CSS
      dell'app host prevalgono comunque (punto 4), quindi un'app che vuole il vecchio colore del
      bordo e le vecchie dimensioni le imposta; il segnaposto più scuro non ha una variabile propria.
    - `passwordReveal` resta, con gli stessi valori e lo stesso default: senza la chiave non c'è il
      controllo per mostrare la password, prima e dopo la 1.0.0.
    - Sulla linea 0.0.x non cambia nulla, e il cambiamento viene annunciato solo nella documentazione.
      È un'eccezione all'ADR 0009, punto 3: un warning per `false` non raggiungerebbe le installazioni
      senza la chiave, che vedono lo stesso cambiamento, e un warning per `true` disturberebbe quelle
      che sono già pronte e non possono ancora rimuovere la chiave.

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
- **`passwordReveal` con `"timed"` come default**: decisa per prima, e sostituita lo stesso giorno da
  `"never"` (punto 6).
- **`"never"` come default solo dalla 1.0.0**: scartata. Pubblicherebbe un default che si sa già che
  cambierà, e aggiungerebbe un'altra breaking change da annunciare.
- **Mantenere il vecchio aspetto alla 1.0.0 dietro la chiave**: scartata dal maintainer, che vuole una
  sola pagina di login.
- **Una durata configurabile**: scartata. È una chiave in più da validare e supportare, e un valore
  alto è `"toggle"` sotto un altro nome.
- **Far ripartire i 10 secondi a ogni tasto premuto**: scartata. La password resterebbe leggibile per
  tutto il tempo in cui l'utente digita.
- **Rendere `SmartLogin` la pagina di default**: scartata. Ha propri difetti di layout e non supporta
  l'autologin.
- **Mantenere entrambe le pagine su un form condiviso**: scartata. Due pagine da testare e
  documentare, per opzioni che stanno in una sola.
- **Rimuovere subito `SmartLogin`**: scartata. Una ricerca del 2026-12-28 su ogni branch dei 120
  repository aziendali con codice web, tra i 203 visibili al maintainer, non ne ha trovato alcun uso,
  il che corregge la premessa dell'ADR 0009 secondo cui i prodotti dell'azienda la usano. La sua
  regola vale ancora: nulla viene rimosso prima della 1.0.0, e il pacchetto è pubblico su npm, quindi
  un'app host esterna all'azienda potrebbe importarla.
- **Mantenere il vecchio comportamento dentro l'adapter `SmartLogin`**: scartata. Manterrebbe il form
  duplicato, e una password mostrata senza limite di tempo.
- **Le opzioni visive in `config.json`**: scartata. Appartengono al codice dell'app host, e l'URL
  dello sfondo potrebbe essere cambiato su un'installazione senza una release.
- **Mantenere `cardVariant="minimal"`**: scartata. Senza la card, le label possono diventare
  illeggibili su uno sfondo scuro o fotografico.
- **Il loader con il logo solo per le app host che passano `loaderProps`**: decisa per prima, il
  2026-12-28, e sostituita lo stesso giorno dal punto 9.
- **Mantenere lo spinner per un caricamento che passa delle loading props**: scartata dal maintainer. La stessa app mostrerebbe due schermate di caricamento diverse; chi vuole lo spinner
  lo passa.
- **Un overlay del loader più scuro per tutti**: scartata per lo stesso motivo dei nuovi default sulla
  pagina.

## Conseguenze

- Le installazioni che non impostano la chiave mantengono il contrasto e le dimensioni dei controlli
  di oggi fino alla 1.0.0, quando l'aspetto della loro pagina di login cambia senza un warning in
  console: la sezione "Aggiornamento alla 1.0.0" del README e le release note sono l'unico annuncio.
- `passwordReveal` diventa public API: dalla 1.0.0 solo una major può rimuoverla.
- Un'app host che imposta `--padding-input` mantiene il proprio padding degli input anche con l'opzione
  attiva, quindi i suoi input raggiungono la dimensione maggiore solo se toglie quella sovrascrittura.
- Con l'opzione attiva, `Login` non raggiunge pienamente il livello WCAG AA. Un'app host che lo
  richiede imposta `--color-primary` e `--color-primary-hover` più scuri.
- Con `"timed"`, chi digita lentamente può vedere la password nascondersi mentre sta ancora
  digitando, e preme di nuovo il controllo.
- Fino alla 1.0.0 `Login` ha due aspetti da testare e documentare, più le sue opzioni visive.
- SPOT-AUTH non usa `SmartLogin`, ma uno dei suoi test verifica che il CSS del bundle contenga
  `#smart-login-page`: dovrà cercare `#login-page` quando SPOT-AUTH si aggiornerà alla versione che
  rilascia l'unione.
- Un'app host che mostra il testo di default del loader lo vede cambiare da "Loading..." a
  "Caricamento...".
- Un'app host sulle rotte del pacchetto senza un proprio componente di caricamento vede il loader con
  il logo al posto dello spinner al suo aggiornamento successivo, e perde i testi e gli stili che aveva
  dato allo spinner tramite le loading props.
- L'overlay più scuro del punto 8 compare solo dove compare lo spinner: sulle rotte dell'app host, o dove un'app host lo passa.
- Un'app host il cui logo ha altri colori riceve i gradienti caldi finché non passa i propri.
