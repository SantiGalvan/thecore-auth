# 6. La configurazione del dispositivo si sovrappone alla configurazione del bundle

Data: 2026-12-10

## Stato

Accettata

## Contesto

`ConfigProvider` leggeva solo la configurazione del bundle (`/config.json`), quindi tutti i
dispositivi che eseguivano la stessa build condividevano un'unica configurazione (#36). Le host app
SPOT RFID permettono già all'utente di scegliere un `config.json` sul dispositivo
(`ConfigFileReader`, `ConfigFileReaderAllBrowser`) per ottenere le chiavi proprie del dispositivo,
ma ogni host app gestiva quel file per conto proprio e nulla lo passava a `ConfigProvider`. Su
Android, le PWA all'interno di spot-wrapper possono ora leggere il file system del dispositivo,
quindi un file scelto sul dispositivo può raggiungere il front end.

## Decisione

1. **Sovrapposizione, non sostituzione.** La configurazione effettiva è la configurazione del bundle
   con la configurazione del dispositivo sovrapposta in modo superficiale: una chiave della
   configurazione del dispositivo sostituisce la stessa chiave della configurazione del bundle,
   oggetti annidati inclusi; ogni altra chiave mantiene il valore del bundle. I valori che
   `ConfigProvider` calcola o inietta (`version`, `sessionKey`, `activity`, gli helper IndexedDB e
   delle date, `deviceConfig`, `saveDeviceConfig`, `clearDeviceConfig`) prevalgono sempre.
2. **Opt-in, UI lasciata alla host app.** `useConfig()` espone `saveDeviceConfig(input)` (oggetto,
   stringa JSON, oppure `File`/`Blob`), `clearDeviceConfig()` e `deviceConfig` (l'oggetto salvato o
   `null`). La host app decide quando chiedere il file, con i componenti di selezione esistenti.
   Una host app che non li chiama mai si comporta esattamente come prima.
3. **Applicata subito.** Salvare o cancellare aggiorna la configurazione effettiva senza ricaricare
   la pagina; la sessione non viene toccata.
4. **Configurazione del bundle non più obbligatoria quando esiste una configurazione del
   dispositivo.** `ErrorPage` compare solo quando mancano entrambe, anche dopo una cancellazione su
   un dispositivo senza configurazione del bundle. La configurazione del dispositivo risiede in un
   database proprio (`thecore-auth-device-config`), creato solo dal primo salvataggio. Una lettura
   IndexedDB fallita all'avvio emette un warning e ripiega sulla configurazione del bundle.

## Opzioni considerate

- **La configurazione del dispositivo sostituisce interamente quella del bundle**: scartata; ogni
  file del dispositivo dovrebbe contenere ogni chiave, e una nuova build che aggiunge una chiave
  richiederebbe un nuovo file su ogni dispositivo.
- **`ConfigProvider` mostra una propria pagina di selezione quando non è salvata alcuna
  configurazione del dispositivo**: scartata; imporrebbe un flusso di setup su ogni installazione e
  romperebbe le host app che già gestiscono il file.
- **Merge profondo**: scartato; una sovrapposizione superficiale è prevedibile, e un dispositivo che
  ha bisogno di un oggetto annidato diverso (es. `axiosErrors`) lo fornisce per intero.

## Conseguenze

- La configurazione del dispositivo persiste attraverso le nuove build; una chiave rinominata nella
  configurazione del bundle può essere oscurata da un valore obsoleto del dispositivo finché la
  configurazione del dispositivo non viene salvata di nuovo o cancellata.
- Un primo avvio senza configurazione del bundle né configurazione del dispositivo salvata non può
  mostrare un selettore: la host app deve distribuire una configurazione del bundle per configurare
  un dispositivo.
- Cambiare `baseUri` o `backendToken` mentre un utente è autenticato non ne causa il logout; la host
  app chiede il file prima del login, oppure ricarica/disconnette dopo il salvataggio.

## Aggiornamento — 2026-12-21

Il punto 1 vale ora per entrambe le configurazioni (#443). I valori che `ConfigProvider` calcola o
inietta venivano scartati solo dalla configurazione del dispositivo, quindi un `config.json` del
bundle con `sessionKey` ma senza `hasSessionKey` arrivava alla host app come `sessionKey`. La regola
di sovrapposizione vive ora in un unico modulo puro, che scarta queste chiavi riservate dalla
configurazione del bundle e da quella del dispositivo prima di sovrapporre l'una all'altra.
