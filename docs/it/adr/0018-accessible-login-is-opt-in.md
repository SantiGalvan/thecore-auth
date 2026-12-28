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
   `Login` usa un contrasto più forte e controlli più grandi e mostra un controllo per rivelare la
   password. Come ogni altra chiave, una config del dispositivo può impostarla per un singolo
   dispositivo (ADR 0006).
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
6. **`SmartLogin` non legge la chiave.** Resta sperimentale e riceve solo le correzioni fatte nei
   componenti che condivide con `Login`.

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
- **Rendere `SmartLogin` la pagina di default**: scartata. Ha propri difetti di layout e non supporta
  l'autologin.

## Conseguenze

- Le installazioni che non impostano la chiave mantengono il contrasto e le dimensioni dei controlli
  di oggi.
- `accessibleLogin` diventa public API: dalla 1.0.0 solo una major può rimuoverla.
- Un'app host che imposta `--padding-input` mantiene il proprio padding degli input anche con l'opzione
  attiva, quindi i suoi input raggiungono la dimensione maggiore solo se toglie quella sovrascrittura.
- Con l'opzione attiva, `Login` non raggiunge pienamente il livello WCAG AA. Un'app host che lo
  richiede imposta `--color-primary` e `--color-primary-hover` più scuri.
- `Login` ha due aspetti da testare e documentare.
