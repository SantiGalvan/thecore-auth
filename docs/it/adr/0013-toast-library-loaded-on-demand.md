# 13. Libreria dei toast caricata on demand

Data: 2026-12-17

## Stato

Accettata. L'opzione di un pacchetto separato per i componenti SPOT RFID e MyTask è risolta
dall'ADR 0016.

## Contesto

Una misurazione sulla 0.0.234 (rolldown, minificata, React e il router esterni) ha rilevato che una
host app con la configurazione consigliata (provider più `PackageRoutes`) porta circa 327 kB di codice
di thecore-auth nel proprio chunk JavaScript iniziale. `sileo` e la sua dipendenza `motion` pesano
142 kB (43%), `ua-parser-js` 20 kB.

I bundler delle host app scartano già gli export inutilizzati: una host app che importa solo
`useStorage` ottiene 29 kB. La configurazione che ogni host app usa include comunque entrambe le
librerie, perché `AlertProvider` importa `useToast` e `useDevice` in modo statico e `DefaultLayout`
monta sempre il `<Toaster>` di sileo. Succede anche con `sileoToastEnabled: false`, il default
documentato.

I toast vengono mostrati in due casi. Su mobile e tablet sostituiscono l'alert quando l'installazione
li abilita. Una host app può anche generarne uno direttamente tramite `useToast`, qualunque cosa dica
la config.

## Decisione

1. **Subito, nelle patch 0.0.x, senza modifiche alla public API:**
   - `sileo` viene caricato con un `import()` dinamico in un chunk dedicato. Il chunk viene caricato
     all'avvio quando `sileoToastEnabled` è attivo, altrimenti alla prima chiamata a `useToast`.
     `DefaultLayout` monta il `<Toaster>` quando il chunk è stato caricato.
   - `AlertProvider` legge il tipo di dispositivo solo quando i toast sono abilitati e
     `customDeviceType` è vuoto, dallo stesso chunk. `ua-parser-js` esce quindi dal chunk iniziale.
     `useDevice` mantiene il proprio import statico e il proprio valore di ritorno.
   - Un alert generato mentre il chunk è in caricamento lo attende e viene mostrato come toast.
   - Se il caricamento del chunk fallisce, gli alert ripiegano sul banner. Le chiamate dirette a
     `useToast` registrano un solo `console.warn` e vengono scartate. La chiamata successiva tenta di
     caricare di nuovo il chunk. Nessun alert, come quello di sessione scaduta, va mai perso.
   - `useToast` mantiene il contratto documentato: `success`, `error`, `info` e `warning` non
     restituiscono nulla, e `promise` restituisce una promise che si risolve con l'esito originale.
   - Uno step `size-check` nel job `test` fa fallire l'esecuzione quando il chunk iniziale della
     configurazione consigliata, o il CSS, supera il proprio budget. Il budget è la dimensione misurata
     dopo questo lavoro più il 5%.
2. **Previsto per la 1.0.0**, una breaking change annunciata tramite deprecazione nelle release notes
   (ADR 0009): `sileo` e `ua-parser-js` diventano **peer dependency opzionali**. Una host app che
   abilita i toast o usa `useToast` installa `sileo`. Una che usa `useDevice`, o abilita i toast senza
   `customDeviceType`, installa `ua-parser-js`. Tutte le altre li eliminano dalle proprie runtime
   dependency e dall'SBOM.

## Opzioni considerate

- **Sostituire sileo con un toast interno**: scartata. Elimina 142 kB e tre pacchetti, ma l'aspetto
  cambia per ogni host app, `sileoToastConfig` va mappata e il codice diventa da mantenere a nostro
  carico.
- **Sostituire ua-parser-js con un rilevamento interno**: scartata. `vendor`, `model` e `browser` di
  `useDevice` diventerebbero meno precisi per le host app che ne dipendono.
- **Rendere entrambi peer opzionali subito**: scartata. Prima della 1.0.0 non si rimuove nulla di ciò
  che è esportato (ADR 0009), e le host app che usano i toast si romperebbero alla loro prossima
  installazione.
- **Mostrare il banner finché il chunk non è caricato**: scartata. Lo stesso messaggio apparirebbe
  diverso a seconda della tempistica, per un ritardo di pochi millisecondi.
- **Spostare i componenti SPOT RFID e MyTask in un pacchetto separato**: scartata per ora. I bundler
  delle host app li scartano già quando non sono usati. Un secondo pacchetto richiederebbe un proprio
  SBOM, una propria release evidence e un proprio periodo di supporto. Da riconsiderare quando si
  farà il grilling della 1.0.0.

## Conseguenze

- Il chunk iniziale della configurazione consigliata perde circa 162 kB minificati (circa 54 kB in
  gzip).
- Le host app richiedono un bundler che separi gli import dinamici (Vite, webpack). Le PWA devono
  mettere in precache il chunk aggiuntivo, cosa che `vite-plugin-pwa` fa per impostazione predefinita.
- `sileo` e `ua-parser-js` restano runtime dependency, quindi presenti nell'SBOM e nell'audit, fino
  alla 1.0.0.
- Una dipendenza aggiunta in seguito deve mantenere il chunk iniziale entro il budget di `size-check`,
  oppure la PR alza esplicitamente il budget.
