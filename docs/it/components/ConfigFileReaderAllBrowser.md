# ConfigFileReaderAllBrowser

> [English](../../../docs/en/components/ConfigFileReaderAllBrowser.md) | [Versión española](../../es/components/ConfigFileReaderAllBrowser.md)

## Panoramica

`ConfigFileReaderAllBrowser` è un componente core che fornisce un selettore di file cross-browser per un file `config.json`. A differenza di [`ConfigFileReader`](./ConfigFileReader.md), renderizza un `<input type="file" accept=".json">` nascosto e usa un `ref` per attivarlo programmaticamente al click del pulsante visibile — rendendolo compatibile con i browser desktop e mobile standard senza richiedere un bridge nativo.

Su iOS (iPad/iPhone/iPod), un messaggio istruzionale aggiuntivo guida l'utente a salvare il file nell'app File di iOS prima di selezionarlo, aggirando le restrizioni di accesso ai file di iOS.

Supporta un'animazione di ingresso opzionale controllata da `isConfigPage` e `show`.

## Import

```jsx
import { ConfigFileReaderAllBrowser } from 'thecore-auth';
```

## Props

| Nome | Tipo | Default | Obbligatorio | Descrizione |
|---|---|---|---|---|
| `handleFileChange` | `function` | — | ✅ | Handler `onChange` per l'input file nascosto. Riceve il `ChangeEvent` nativo. Usare `event.target.files[0]` per leggere il file selezionato. |
| `show` | `boolean` | — | — | Quando `isConfigPage` è `true`, controlla l'animazione di ingresso: `true` → visibile, `false` → nascosto con offset verso il basso. |
| `isConfigPage` | `boolean` | — | — | Abilita il comportamento animato show/hide guidato da `show`. Quando `false`, il componente è sempre completamente visibile senza animazione. |
| `title` | `ReactNode` | "Seleziona il file **config.json** per recuperare le chiavi univoche del dispositivo" | — | Testo del titolo. Accetta markup, ad esempio `<>Select the <strong>config.json</strong> file</>`. |
| `iosHint` | `ReactNode` | "Su iPhone/iPad: ricevi il file **config.json** e salvalo nell'app **File** prima di selezionarlo." | — | Suggerimento mostrato solo sui dispositivi iOS (vedi Note). |
| `buttonLabel` | `ReactNode` | "Seleziona file" | — | Testo del pulsante che apre il selettore di file; è anche il suo nome accessibile. |

## Variabili CSS

Questo componente non usa variabili CSS specifiche per SPOT RFID. Si applicano le variabili di layout generali dell'applicazione ospite.

## Utilizzo

```jsx
import { ConfigFileReaderAllBrowser } from 'thecore-auth';

function ConfigPage({ isReady }) {
  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const config = JSON.parse(e.target.result);
        console.log('Loaded config:', config);
      } catch {
        console.error('Invalid JSON file');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div>
      <ConfigFileReaderAllBrowser
        isConfigPage={true}
        show={isReady}
        handleFileChange={handleFileChange}
      />
    </div>
  );
}
```

Con i testi in un'altra lingua:

```jsx
<ConfigFileReaderAllBrowser
  handleFileChange={handleFileChange}
  title={<>Select the device <strong>config.json</strong></>}
  iosHint="On iPhone/iPad, save the file in the Files app first."
  buttonLabel="Choose file"
/>
```

## Note

- Il rilevamento iOS (`/iPad|iPhone|iPod/` in `navigator.userAgent`, oppure uno user agent `Macintosh` con `navigator.maxTouchPoints > 1` — l'iPad in modalità desktop che Safari su iPadOS 13+ usa di default) viene eseguito al momento della valutazione del modulo, non all'interno del componente — non è reattivo ai cambiamenti dello user-agent durante la sessione.
- L'`<input type="file">` nascosto accetta solo file `.json` (`accept=".json"`). La restrizione del tipo di file è applicata dalla UI del browser; `handleFileChange` dovrebbe comunque validare il contenuto del file.
- Ogni clic sul bottone svuota l'input nascosto prima di aprire il selettore, così l'utente può selezionare di nuovo lo stesso `config.json` (ad esempio dopo aver corretto un file rifiutato dall'app host) e `handleFileChange` viene comunque chiamato. L'evento ricevuto dall'host non cambia.
- Usare questo componente invece di [`ConfigFileReader`](./ConfigFileReader.md), che è deprecato e rimosso nella 1.0.0.
- Per fare del file scelto la configurazione propria di questo dispositivo, passarlo a `saveDeviceConfig` di `useConfig()` (`await saveDeviceConfig(event.target.files[0])`): vedi [Configurazione del dispositivo](../contexts/ConfigProvider.md#configurazione-del-dispositivo).
- Il comportamento dell'animazione è identico a `ConfigFileReader`: attivo solo quando `isConfigPage={true}`.
- Senza `title`, `iosHint` e `buttonLabel` i testi sono quelli italiani indicati sopra, invariati rispetto alle versioni precedenti.
