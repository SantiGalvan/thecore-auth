# 16. I Product component escono dal pacchetto alla 1.0.0

Data: 2026-12-21

## Stato

Accettata. Risolve l'opzione che l'ADR 0013 aveva lasciato aperta ("Spostare i componenti SPOT RFID e
MyTask in un pacchetto separato: scartata per ora, da riconsiderare quando si farà il grilling della
1.0.0").

## Contesto

Il pacchetto esporta componenti scritti per singoli prodotti downstream:

- sotto `src/components/SPOT RFID/`, per MyTrack: `Header` (logo MyTrack di default, route
  `home/:id` fissata nel codice), `CardInputTag` (campi RFID TID/EPC), `CardInputRange` (slider della
  potenza di lettura), `InputGroup` (label e input con le variabili CSS `--*-spot-rfid-*`) e i
  selettori della config del dispositivo `ConfigFileReader` e `ConfigFileReaderAllBrowser`;
- sotto `src/components/MyTask/`: `Loader` e `LogoLoader`.

Dalla 1.0.0 ogni export fa parte della public API per almeno cinque anni (ADR 0009, ADR 0010).
Alcuni di questi componenti non sono affatto legati al proprio prodotto (`Loader`, `LogoLoader`, i
selettori della config, che servono la config del dispositivo dell'ADR 0006); altri hanno un nucleo
riutilizzabile avvolto in dettagli di prodotto (`Header`, `CardInputRange`); altri ancora sono solo
codice di prodotto (`CardInputTag`, `InputGroup`). MyTrack resta sulla linea di manutenzione 0.0.x
finché usa l'autologin con il backend token (ADR 0010), e lì deve continuare a funzionare senza
modifiche.

## Decisione

*(Modificata il 2026-12-28, #539: dalla 0.1.0 la linea precedente alla 1.0.0 è la 0.x (ADR 0009,
decisione 6). In tutto questo ADR, leggi "0.0.x" come "0.x".)*

1. **Product component** (`CONTEXT.md`): un componente esportato scritto per un singolo prodotto
   downstream. I Product component restano sulla linea 0.0.x e escono dal pacchetto alla 1.0.0; dalla
   1.x vivono nel codice del prodotto stesso, non in un nuovo pacchetto. Per SPOT RFID si tratta del
   pacchetto esistente `@dev/spot-rfid`, da cui dipendono già tutti i pacchetti `@dev/spot-rfid-*`.
2. **Le parti riutilizzabili passano subito al nucleo del pacchetto**, sulla linea 0.0.x, senza
   cambiare ciò che le host app importano:
   - `Loader` e `LogoLoader` passano a `src/components/loading/`; la cartella `MyTask/` sparisce.
   - `ConfigFileReader` e `ConfigFileReaderAllBrowser` passano a `src/components/config/`.
     `ConfigFileReaderAllBrowser` riceve i propri testi come prop, con gli attuali testi italiani come
     default. `ConfigFileReader` è deprecato a suo favore.
   - Nuovo `AppHeader` (`src/components/header/`): logo, titolo della pagina e pulsanti di
     logout/indietro, tutti guidati da prop. Il pacchetto non disegna nessun logo di default.
     Qualunque cosa dicano le prop, non mostra mai il pulsante di logout in una sessione con backend
     token.
   - Nuovo `RangeCard` (`src/components/card/`): una card con uno slider range e un pulsante di
     salvataggio.
   - `Header` e `CardInputRange` diventano semplici adapter sopra `AppHeader` e `RangeCard`, che
     mantengono per MyTrack le prop, l'aspetto e il comportamento attuali.
3. **I Product component escono alla 1.0.0**: `Header`, `CardInputTag`, `CardInputRange`,
   `InputGroup`, l'asset `MyTrack.svg`, la chiave di config `showHeaderButton` (letta solo da
   `Header`) e le variabili CSS `--color-spot-rfid-input-border`, `--shadow-spot-rfid-input` e
   `--shadow-spot-rfid-error` (usate solo da `InputGroup`). `ConfigFileReader` esce insieme a loro.
4. **Deprecati da subito** (ADR 0009 §3): ciascuno è documentato come deprecato e, quando viene usato,
   registra un solo `console.warn` per caricamento di pagina che indica il suo sostituto
   (`AppHeader`, `RangeCard`, `ConfigFileReaderAllBrowser`, oppure "copialo nella tua app") e la 1.0.0
   come major che lo rimuove. MyTrack sulla linea 0.0.x continua a vedere questi warning; non
   cambiano nulla a runtime.

## Opzioni considerate

- **Un nuovo pacchetto per i componenti SPOT RFID**: scartata. Una volta che le parti riutilizzabili
  sono nel nucleo, ciò che resta sono due piccoli componenti usati da un solo prodotto, che ha già un
  pacchetto base; un nuovo pacchetto richiederebbe un proprio SBOM, una propria release evidence, un
  proprio audit e un proprio periodo di supporto.
- **Mantenere i Product component nel pacchetto dopo la 1.0.0**: scartata. Legherebbero la public API
  del pacchetto, e i suoi cinque anni di supporto, alle esigenze di un solo prodotto.
- **Rendere generico ogni componente SPOT RFID**: scartata per `InputGroup` (il nucleo ha già `Input`
  e `InputLabel`) e `CardInputTag` (solo RFID). Una API generica che nessun altro usa va comunque
  supportata dopo la 1.0.0.
- **Annunciare la rimozione senza warning di deprecazione**: scartata; l'ADR 0009 §3 vale per ogni
  rimozione, e una host app diversa da MyTrack la scoprirebbe altrimenti solo alla 1.0.0.

## Conseguenze

- Le host app sulla 0.0.x non cambiano nulla; possono adottare `AppHeader` e `RangeCard` quando
  vogliono.
- Quando i pacchetti SPOT RFID passeranno alla 1.x (dopo i metodi di login sicuri della fase 2),
  `@dev/spot-rfid` acquisisce `InputGroup`, `CardInputTag` e le tre variabili CSS con gli stessi nomi,
  così gli override delle installazioni (Florim) continuano a funzionare; `spot-rfid-configuration`
  passa a `RangeCard` e `spot-rfid-frontend-commons` a `AppHeader`. Nessun progetto SPOT usa
  `ConfigFileReader`. Un task Odoo nel progetto MyTrack registra i passaggi.
- La sezione "Upgrading to 1.0.0" del README ("Aggiornamento alla 1.0.0" in `DOCUMENTATION_IT.md`) elenca ogni rimozione.
- Un nuovo componente proposto per un solo prodotto è un Product component: va nel codice di quel
  prodotto, non nel pacchetto.
