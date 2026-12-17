# useToast

> [English](../../../docs/en/hooks/useToast.md) | [Versión española](../../es/hooks/useToast.md)

## Panoramica

`useToast` fornisce un'interfaccia tipizzata intorno alla libreria di notifiche [Sileo](https://github.com/sileo-js/sileo). Espone una funzione per ogni variante di toast — `success`, `error`, `info`, `warning` e `promise` — in modo che i componenti possano mostrare messaggi di feedback senza importare Sileo direttamente.

## Importazione

```js
import { useToast } from 'thecore-auth';
```

## Parametri

Questo hook non accetta parametri.

## Valore restituito

| Chiave | Tipo | Descrizione |
|--------|------|-------------|
| `success` | `(title: string, description?: string) => void` | Mostra un toast verde di successo. |
| `error` | `(title: string, description?: string) => void` | Mostra un toast rosso di errore. |
| `info` | `(title: string, description?: string) => void` | Mostra un toast blu informativo. |
| `warning` | `(title: string, description?: string) => void` | Mostra un toast arancione di avviso. |
| `promise` | `(promise: Promise \| () => Promise, messages: object) => Promise` | Mostra un toast di caricamento che passa a successo o errore in base all'esito della promise. Restituisce una promise che si risolve con l'esito originale, anche quando il toast non può essere mostrato. |

### Messaggi di `promise`

| Chiave | Valori accettati |
|--------|------------------|
| `loading` | Una stringa (il titolo del toast) o un oggetto Sileo `{ title, icon }`. |
| `success` | Una stringa, un oggetto di opzioni Sileo (`{ title, description, ... }`) o una funzione `(data) => string \| object`. |
| `error` | Una stringa, un oggetto di opzioni Sileo o una funzione `(err) => string \| object`. |

Una stringa semplice, anche quando è restituita da una funzione, diventa il titolo del toast (`'Saved'` equivale a `{ title: 'Saved' }`). Le altre chiavi di `messages` (`action`, `position`) vengono passate a Sileo invariate.

## Utilizzo

```jsx
import { useToast } from 'thecore-auth';

function SaveButton({ onSave }) {
  const toast = useToast();

  const handleClick = async () => {
    try {
      await toast.promise(
        onSave(),
        {
          loading: 'Salvataggio in corso...',
          success: { title: 'Salvato', description: 'Le modifiche sono state salvate.' },
          error:   { title: 'Errore',  description: 'Impossibile salvare. Riprova.' },
        }
      );
    } catch {
      toast.error('Errore imprevisto', 'Contatta il supporto.');
    }
  };

  return <button onClick={handleClick}>Salva</button>;
}

// Simple feedback example
function DeleteButton({ onDelete }) {
  const { success, error } = useToast();

  const handleDelete = async () => {
    try {
      await onDelete();
      success('Eliminato', 'L'elemento è stato rimosso con successo.');
    } catch {
      error('Eliminazione fallita', 'L'elemento non può essere rimosso.');
    }
  };

  return <button onClick={handleDelete}>Elimina</button>;
}
```

## Note

- **Caricata on demand.** La libreria Sileo non fa parte del JavaScript iniziale della tua app: il primo toast la carica, in un chunk dedicato, e il toast compare una volta completato il caricamento. Quando l'installazione abilita i toast (`sileoToastEnabled: true`), `DefaultLayout` avvia invece il caricamento all'avvio. Il tuo bundler deve supportare lo split degli import dinamici (Vite e webpack lo fanno).
- **PWA:** il chunk dei toast è un normale chunk della tua build. Assicurati che il tuo service worker lo metta in precache, come fa per ogni altro chunk (`vite-plugin-pwa` lo fa di default), altrimenti i toast non verranno mostrati offline finché non è in cache.
- **Caricamento fallito.** Se il chunk non può essere caricato (es. errore di rete), il toast viene scartato e viene registrato un solo `console.warn` per ogni caricamento fallito. Il toast successivo riprova a caricare il chunk. `promise` si risolve comunque con l'esito originale.
- I toast sono disegnati da `DefaultLayout`, che monta il viewport dei toast una volta caricata la libreria. `useToast` racchiude solo l'API imperativa — non monta il viewport.
- Il metodo `promise` racchiude `sileo.promise`: oggetti e funzioni seguono la documentazione di Sileo, e `useToast` trasforma inoltre le stringhe semplici in `{ title }` (Sileo da solo le ignora).
- Tutte le funzioni restituite vengono ricreate ad ogni render (nessun `useCallback`). Se vengono passate come props o usate nelle dipendenze di `useEffect`, memorizzare con useCallback al punto di chiamata se necessario.
