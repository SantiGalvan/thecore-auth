# useIndexedDB

> [English](../../../docs/en/hooks/useIndexedDB.md) | [Versione italiana](../../it/hooks/useIndexedDB.md)

## Descripción general

`useIndexedDB` abre una base de datos IndexedDB y expone una interfaz CRUD basada en Promise para un único almacén de objetos. La conexión a la base de datos se abre al montarse y se cierra al desmontarse. Un flag `isReady` señala cuándo la base de datos está abierta y las operaciones pueden realizarse de forma segura.

## Importación

```js
import { useIndexedDB } from 'thecore-auth';
```

## Parámetros

| Nombre | Tipo | Por defecto | Descripción |
|--------|------|-------------|-------------|
| `dbName` | `string` | — | Nombre de la base de datos IndexedDB a abrir o crear. |
| `storeName` | `string` | — | Nombre del almacén de objetos a usar dentro de la base de datos. Se crea automáticamente en la primera apertura. |
| `version` | `number` | `1` | Versión mínima del esquema de la base de datos a abrir. Un valor mayor desencadena una migración `onupgradeneeded`; cuando la base de datos ya está en una versión superior (por ejemplo, tras añadir otro almacén), el hook abre esa versión. |

## Valor de retorno

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `isReady` | `boolean` | `true` una vez que la conexión a la base de datos está abierta y las operaciones pueden ejecutarse. Vuelve a `false` mientras se abre una nueva base de datos tras un cambio de `dbName`, `storeName` o `version`. |
| `get` | `(key: any) => Promise<any>` | Recupera el registro que coincide con la clave primaria. Resuelve `undefined` si no se encuentra. |
| `getAll` | `() => Promise<any[]>` | Recupera todos los registros del almacén. |
| `set` | `(data: object) => Promise<IDBValidKey>` | Inserta o actualiza un registro. El objeto `data` debe incluir el campo `id` (keyPath). |
| `setWithAutoId` | `(data: object) => Promise<IDBValidKey>` | Igual que `set`, pero genera automáticamente un `id` numérico único si `data.id` está ausente. Se conserva un `id` de `0`. El `id` generado también se escribe en el objeto `data` que recibe. |
| `remove` | `(id: any) => Promise<true>` | Elimina el registro con la clave primaria especificada. |
| `clear` | `() => Promise<true>` | Elimina todos los registros del almacén. |

## Uso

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
    await setWithAutoId({ text: 'Nueva nota', createdAt: Date.now() });
    setNotes(await getAll());
  };

  const deleteNote = async (id) => {
    await remove(id);
    setNotes(await getAll());
  };

  return (
    <div>
      <button onClick={addNote}>Agregar nota</button>
      <ul>
        {notes.map(n => (
          <li key={n.id}>
            {n.text} <button onClick={() => deleteNote(n.id)}>Eliminar</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

## Notas

- El almacén de objetos se crea con `keyPath: "id"` en la primera apertura. Los registros deben incluir un campo `id` cuando se usa `set` directamente.
- `setWithAutoId` genera IDs usando `Date.now()` e incrementa hasta encontrar un valor sin colisiones — adecuado para escrituras de bajo volumen; no recomendado para escenarios de alta concurrencia.
- Todas las operaciones rechazan con una cadena de error (`"DB non pronto"`) si se llaman antes de que `isReady` sea `true`.
- Cuando `dbName`, `storeName` o `version` cambian, el hook cierra la conexión anterior y `isReady` pasa a `false` hasta que se abre la nueva base de datos; las operaciones llamadas en esa ventana rechazan con `"DB non pronto"`.
- Solo se gestiona un almacén de objetos por instancia del hook. Para múltiples almacenes, instanciar el hook varias veces con el mismo `dbName` y diferentes valores `storeName`.
- La conexión a la base de datos se cierra automáticamente cuando el componente se desmonta, también cuando se desmonta antes de que la base de datos se haya abierto.

## Varios almacenes en una base de datos

IndexedDB solo crea un almacén durante una actualización de versión. Cuando falta el almacén que pide un hook, el hook reabre la base de datos en la versión siguiente y lo crea allí, de modo que todos los almacenes de una base de datos se crean sea cual sea el orden en que se monten los hooks, y se puede añadir un nuevo `storeName` a una base de datos existente sin cambiar `version`.

- Mientras otro hook añade su almacén, los hooks que ya están abiertos sobre esa base de datos cierran su conexión, dejan pasar la actualización y reabren en la nueva versión. En esa breve ventana `isReady` pasa a `false` y las operaciones rechazan con `"DB non pronto"`; un efecto que dependa de `isReady` se vuelve a ejecutar cuando regresa a `true`.
- La actualización espera mientras una conexión ajena a estos hooks (otra pestaña, o una que la propia aplicación host haya abierto) siga abierta sin cerrarse en `versionchange`; el hook registra un `console.warn` y queda listo cuando esa conexión se cierra.
- `indexedDB.deleteDatabase` sigue esperando hasta que todos los hooks de la base de datos se desmonten.
