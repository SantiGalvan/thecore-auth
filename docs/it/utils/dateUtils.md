# dateUtils

> [English](../../utils/dateUtils.md) | [Versión española](../../es/utils/dateUtils.md)

## Panoramica

`dateUtils` è una raccolta di funzioni pure per la formattazione, la manipolazione e la conversione di oggetti `Date`. Tutte le funzioni sono non-mutanti: restituiscono sempre un nuovo valore e lasciano la `Date` originale invariata.

## Import

```js
import {
  toDatetimeLocalValue,
  setTime,
  subtractDays,
  parseUtcToLocal,
  toDateValue,
} from 'thecore-auth';
```

## Funzioni

### `toDatetimeLocalValue(date)`

Converte un oggetto `Date` in una stringa compatibile con `<input type="datetime-local">`.

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `date` | `Date` | La data da convertire. |

**Restituisce:** `string` — nel formato `"YYYY-MM-DDTHH:mm"`. Restituisce `''` se `date` non è un'istanza di `Date`.

```js
const dt = new Date(2025, 5, 23, 14, 30); // 23 giu 2025, 14:30
toDatetimeLocalValue(dt); // "2025-06-23T14:30"
```

---

### `setTime(date, hours, minutes, seconds)`

Restituisce una nuova `Date` con le componenti orarie specificate applicate alla data fornita.

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `date` | `Date` | La data base. |
| `hours` | `number` | Ore da impostare (0–23). |
| `minutes` | `number` | Minuti da impostare (0–59). Default `0`. |
| `seconds` | `number` | Secondi da impostare (0–59). Default `0`. |

**Restituisce:** `Date` — nuova data con l'orario specificato. Restituisce `null` se `date` non è un'istanza di `Date`.

```js
const base = new Date(2025, 5, 23);
setTime(base, 9, 30); // 2025-06-23 09:30:00
setTime(base, 17, 0, 0); // 2025-06-23 17:00:00
```

---

### `subtractDays(date, days)`

Restituisce una nuova `Date` che precede di `days` giorni la data fornita.

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `date` | `Date` | La data di partenza. |
| `days` | `number` | Numero di giorni da sottrarre. |

**Restituisce:** `Date` — nuova data spostata indietro di `days` giorni. Restituisce `null` se `date` non è un'istanza di `Date`.

```js
const today = new Date(2025, 5, 23);
subtractDays(today, 7); // 2025-06-16
subtractDays(today, 1); // 2025-06-22
```

---

### `parseUtcToLocal(utcString)`

Analizza una stringa di data UTC e restituisce una `Date` il cui orologio **locale** mostra l'orario dell'orologio **UTC** della stringa. Il giorno e l'ora letti tramite i getter locali (`getDate()`, `getHours()`, …) sono quelli scritti nella stringa, qualunque sia il fuso orario dell'utente.

Il risultato non è lo stesso istante della stringa (tranne dove l'offset del fuso orario è 0): è traslato dell'offset del fuso orario. Per convertire un timestamp UTC nell'ora locale dell'utente, usa invece `new Date(utcString)`.

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `utcString` | `string` | Una stringa di data UTC (es. `"2025-06-23T12:00:00Z"`). |

**Restituisce:** `Date` — una `Date` i cui campi locali riportano i valori dell'orologio UTC di `utcString`.

```js
// In qualsiasi fuso orario (es. Europe/Rome, UTC+2 a giugno):
const d = parseUtcToLocal('2025-06-23T10:00:00Z');
d.getDate();  // 23
d.getHours(); // 10 (new Date('2025-06-23T10:00:00Z').getHours() sarebbe 12)
```

---

### `toDateValue(date)`

Converte un oggetto `Date` in una stringa compatibile con `<input type="date">` a partire dal suo giorno di calendario **locale** (come `toDatetimeLocalValue`).

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `date` | `Date` | La data da convertire. |

**Restituisce:** `string` — nel formato `"YYYY-MM-DD"`. Restituisce `''` se `date` non è un'istanza di `Date`.

```js
const d = new Date(2025, 5, 23); // 23 giu 2025, mezzanotte locale
toDateValue(d); // "2025-06-23"
```

---

## Utilizzo

```jsx
import { toDatetimeLocalValue, setTime, subtractDays, toDateValue } from 'thecore-auth';

function ShiftScheduler({ shiftDate }) {
  // Limita le prenotazioni agli ultimi 30 giorni
  const earliest = subtractDays(new Date(), 30);

  // Costruisce il valore datetime-local per l'inizio del turno alle 08:00
  const shiftStart = setTime(shiftDate, 8, 0, 0);
  const shiftStartValue = toDatetimeLocalValue(shiftStart);

  // Costruisce il valore datetime-local per la fine alle 17:00
  const shiftEnd = setTime(shiftDate, 17, 0, 0);
  const shiftEndValue = toDatetimeLocalValue(shiftEnd);

  // Costruisce il valore date per il giorno del turno (giorno di calendario locale)
  const dateInputValue = toDateValue(shiftDate);

  return (
    <form>
      <input type="date" value={dateInputValue} min={toDateValue(earliest)} readOnly />
      <input type="datetime-local" value={shiftStartValue} readOnly />
      <input type="datetime-local" value={shiftEndValue} readOnly />
    </form>
  );
}
```

## Note

- Tutte le funzioni sono **pure**: non modificano mai la `Date` di input.
- `toDatetimeLocalValue` usa le componenti dell'**ora locale** (`getHours`, `getDate`, …), quindi il risultato riflette il fuso orario dell'utente.
- `toDateValue` usa le **componenti dell'ora locale** (`getFullYear`, `getMonth`, `getDate`), come `toDatetimeLocalValue`: il valore di un `<input type="date">` è un giorno di calendario locale. Legge correttamente il risultato di `parseUtcToLocal` (`toDateValue(parseUtcToLocal('2025-06-23T00:00:00Z'))` vale `"2025-06-23"` sia a est sia a ovest di UTC; solo dove l'ora legale scatta a mezzanotte locale, come in America/Santiago il 2025-04-06, quel giorno risulta il giorno prima). Una `Date` a mezzanotte UTC, come `new Date('2025-06-23')`, a ovest di UTC dà il giorno precedente (`"2025-06-22"` in America/New_York): passala prima da `parseUtcToLocal` per mantenere il giorno scritto nella stringa.
- `parseUtcToLocal` somma `getTimezoneOffset()` all'istante, così l'orologio locale mostra l'orario dell'orologio UTC. Usala quando il server invia una data senza orario o un orario fisso con una `Z` (es. un turno "alle 10:00" salvato come `10:00Z`) che deve essere letto allo stesso modo in ogni fuso orario. Per una vera conversione nell'ora locale dell'utente, usa `new Date(utcString)`. L'offset è quello dell'istante originale, quindi un orario a ridosso di un cambio dell'ora legale (entro l'offset) risulta sfasato di un'ora (in Europe/Rome `2025-03-30T01:30:00Z` segna le 00:30); le date a mezzanotte UTC non sono interessate.
- `setTime` azzera i millisecondi oltre a impostare ore, minuti e secondi specificati.
