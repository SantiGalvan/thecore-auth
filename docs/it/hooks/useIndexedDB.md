# useIndexedDB

> [English](../../../docs/en/hooks/useIndexedDB.md) | [Versión española](../../es/hooks/useIndexedDB.md)

## Panoramica

`useIndexedDB` apre un database IndexedDB ed espone un'interfaccia CRUD basata su Promise per un singolo object store. La connessione al database viene aperta al mount e chiusa all'unmount. Un flag `isReady` segnala quando il database è aperto e le operazioni possono essere eseguite in sicurezza.

## Importazione

```js
import { useIndexedDB } from 'thecore-auth';
```

## Parametri

| Nome | Tipo | Default | Descrizione |
|------|------|---------|-------------|
| `dbName` | `string` | — | Nome del database IndexedDB da aprire o creare. |
| `storeName` | `string` | — | Nome dell'object store da usare nel database. Creato automaticamente alla prima apertura. |
| `version` | `number` | `1` | Versione minima dello schema del database da aprire. Un valore più alto innesca una migrazione `onupgradeneeded`; quando il database è già a una versione superiore (per esempio dopo l'aggiunta di un altro store), l'hook apre quella versione. |

## Valore restituito

| Chiave | Tipo | Descrizione |
|--------|------|-------------|
| `isReady` | `boolean` | `true` una volta che la connessione al database è aperta e le operazioni possono essere eseguite. Torna a `false` mentre si apre un nuovo database dopo una modifica di `dbName`, `storeName` o `version`. |
| `get` | `(key: any) => Promise<any>` | Recupera il record corrispondente alla chiave primaria. Risolve `undefined` se non trovato. |
| `getAll` | `() => Promise<any[]>` | Recupera tutti i record nello store. |
| `set` | `(data: object) => Promise<IDBValidKey>` | Inserisce o aggiorna un record. L'oggetto `data` deve includere il campo `id` (keyPath). |
| `setWithAutoId` | `(data: object) => Promise<IDBValidKey>` | Come `set`, ma genera automaticamente un `id` numerico univoco se `data.id` è assente. Un `id` pari a `0` viene mantenuto. L'`id` generato viene scritto anche nell'oggetto `data` ricevuto. |
| `remove` | `(id: any) => Promise<true>` | Elimina il record con la chiave primaria specificata. |
| `clear` | `() => Promise<true>` | Elimina tutti i record nello store. |

## Utilizzo

```jsx
import { useIndexedDB } from 'thecore-auth';

function NoteList() {
  const { isReady, getAll, setWithAutoId, remove } = useIndexedDB('notesDB', 'notes');
  const [notes, setNotes] = React.useState([]);

  // Load all notes once the DB is open
  React.useEffect(() => {
    if (!isReady) return;
    getAll().then(setNotes);
  }, [isReady, getAll]);

  const addNote = async () => {
    await setWithAutoId({ text: 'Nuova nota', createdAt: Date.now() });
    setNotes(await getAll());
  };

  const deleteNote = async (id) => {
    await remove(id);
    setNotes(await getAll());
  };

  return (
    <div>
      <button onClick={addNote}>Aggiungi nota</button>
      <ul>
        {notes.map(n => (
          <li key={n.id}>
            {n.text} <button onClick={() => deleteNote(n.id)}>Elimina</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

## Note

- L'object store viene creato con `keyPath: "id"` alla prima apertura. I record devono includere un campo `id` quando si usa direttamente `set`.
- `setWithAutoId` genera ID usando `Date.now()` e incrementa fino a trovare un valore senza collisioni — adatto per scritture a basso volume; non raccomandato per scenari ad alta concorrenza.
- Tutte le operazioni rifiutano con una stringa di errore (`"DB non pronto"`) se chiamate prima che `isReady` sia `true`.
- Quando `dbName`, `storeName` o `version` cambiano, l'hook chiude la vecchia connessione e `isReady` diventa `false` finché il nuovo database non si apre; le operazioni chiamate in quella finestra rifiutano con `"DB non pronto"`.
- Per ogni istanza dell'hook viene gestito un solo object store. Per più store, istanziare l'hook più volte con lo stesso `dbName` e diversi valori `storeName`.
- La connessione al database viene chiusa automaticamente quando il componente viene smontato, anche se lo smontaggio avviene prima che il database sia stato aperto.

## Più store in un database

IndexedDB crea uno store solo durante un upgrade di versione. Quando lo store richiesto da un hook manca, l'hook riapre il database alla versione successiva e lo crea in quel momento: ogni store di un database viene quindi creato qualunque sia l'ordine di mount degli hook, e un nuovo `storeName` può essere aggiunto a un database esistente senza modificare `version`.

- Mentre un altro hook aggiunge il proprio store, gli hook già aperti su quel database chiudono la connessione, lasciano passare l'upgrade e riaprono alla nuova versione. In quella breve finestra `isReady` diventa `false` e le operazioni rifiutano con `"DB non pronto"`; un effect che dipende da `isReady` viene rieseguito quando torna `true`.
- L'upgrade resta in attesa finché una connessione esterna a questi hook (un'altra scheda, o una aperta direttamente dall'app host) rimane aperta senza chiudersi su `versionchange`; l'hook registra un `console.warn` e diventa pronto quando quella connessione si chiude.
- `indexedDB.deleteDatabase` attende comunque che tutti gli hook sul database siano smontati.
