# dateUtils

> [Versione italiana](../../it/utils/dateUtils.md) | [Versión española](../../es/utils/dateUtils.md)

## Overview

`dateUtils` is a collection of pure date utility functions for formatting, manipulating, and converting `Date` objects. All functions are non-mutating: they always return a new value and leave the original `Date` unchanged.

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

## Functions

### `toDatetimeLocalValue(date)`

Converts a `Date` object to a string compatible with `<input type="datetime-local">`.

| Name | Type | Description |
|------|------|-------------|
| `date` | `Date` | The date to convert. |

**Returns:** `string` — formatted as `"YYYY-MM-DDTHH:mm"`. Returns `''` if `date` is not a `Date` instance.

```js
const dt = new Date(2025, 5, 23, 14, 30); // 23 Jun 2025, 14:30
toDatetimeLocalValue(dt); // "2025-06-23T14:30"
```

---

### `setTime(date, hours, minutes, seconds)`

Returns a new `Date` with the specified time components applied to the given date.

| Name | Type | Description |
|------|------|-------------|
| `date` | `Date` | The base date. |
| `hours` | `number` | Hours to set (0–23). |
| `minutes` | `number` | Minutes to set (0–59). Defaults to `0`. |
| `seconds` | `number` | Seconds to set (0–59). Defaults to `0`. |

**Returns:** `Date` — new date with the given time. Returns `null` if `date` is not a `Date` instance.

```js
const base = new Date(2025, 5, 23);
setTime(base, 9, 30); // 2025-06-23 09:30:00
setTime(base, 17, 0, 0); // 2025-06-23 17:00:00
```

---

### `subtractDays(date, days)`

Returns a new `Date` that is `days` days before the given date.

| Name | Type | Description |
|------|------|-------------|
| `date` | `Date` | The starting date. |
| `days` | `number` | Number of days to subtract. |

**Returns:** `Date` — new date shifted back by `days` days. Returns `null` if `date` is not a `Date` instance.

```js
const today = new Date(2025, 5, 23);
subtractDays(today, 7); // 2025-06-16
subtractDays(today, 1); // 2025-06-22
```

---

### `parseUtcToLocal(utcString)`

Parses a UTC date string and returns a `Date` whose **local** clock shows the **UTC** clock time of the string. The day and time read through the local getters (`getDate()`, `getHours()`, …) are the ones written in the string, whatever the user's timezone.

The result is not the same instant as the string (except where the timezone offset is 0): it is shifted by the timezone offset. To convert a UTC timestamp to the user's local time, use `new Date(utcString)` instead.

| Name | Type | Description |
|------|------|-------------|
| `utcString` | `string` | A UTC date string (e.g. `"2025-06-23T12:00:00Z"`). |

**Returns:** `Date` — a `Date` whose local fields carry the UTC clock values of `utcString`.

```js
// In any timezone (e.g. Europe/Rome, UTC+2 in June):
const d = parseUtcToLocal('2025-06-23T10:00:00Z');
d.getDate();  // 23
d.getHours(); // 10 (new Date('2025-06-23T10:00:00Z').getHours() would be 12)
```

---

### `toDateValue(date)`

Converts a `Date` object to a string compatible with `<input type="date">`, from its **local** calendar day (like `toDatetimeLocalValue`).

| Name | Type | Description |
|------|------|-------------|
| `date` | `Date` | The date to convert. |

**Returns:** `string` — formatted as `"YYYY-MM-DD"`. Returns `''` if `date` is not a `Date` instance.

```js
const d = new Date(2025, 5, 23); // 23 Jun 2025, local midnight
toDateValue(d); // "2025-06-23"
```

---

## Usage

```jsx
import { toDatetimeLocalValue, setTime, subtractDays, toDateValue } from 'thecore-auth';

function ShiftScheduler({ shiftDate }) {
  // Restrict bookings to the past 30 days
  const earliest = subtractDays(new Date(), 30);

  // Build a datetime-local value for the start of the shift day at 08:00
  const shiftStart = setTime(shiftDate, 8, 0, 0);
  const shiftStartValue = toDatetimeLocalValue(shiftStart);

  // Build a datetime-local value for the end at 17:00
  const shiftEnd = setTime(shiftDate, 17, 0, 0);
  const shiftEndValue = toDatetimeLocalValue(shiftEnd);

  // Build a date value for the shift day (local calendar day)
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

## Notes

- All functions are **pure**: they never mutate the input `Date`.
- `toDatetimeLocalValue` uses **local time** components (`getHours`, `getDate`, …), so the output reflects the user's timezone.
- `toDateValue` uses **local time** components (`getFullYear`, `getMonth`, `getDate`), like `toDatetimeLocalValue`: the value of an `<input type="date">` is a local calendar day. It reads `parseUtcToLocal`'s result correctly (`toDateValue(parseUtcToLocal('2025-06-23T00:00:00Z'))` is `"2025-06-23"` east and west of UTC; only where daylight saving time starts at local midnight, as in America/Santiago on 2025-04-06, that day reads one day earlier). A `Date` at UTC midnight, such as `new Date('2025-06-23')`, gives the previous day west of UTC (`"2025-06-22"` in America/New_York): pass it through `parseUtcToLocal` first to keep the day written in the string.
- `parseUtcToLocal` adds `getTimezoneOffset()` to the instant, so the local clock shows the UTC clock time. Use it when the server sends a date-only value or a wall-clock time with a `Z` (e.g. a shift "at 10:00" stored as `10:00Z`) that must read the same in every timezone. For a real conversion to the user's local time, use `new Date(utcString)`. The offset is the one of the original instant, so a time within the offset of a daylight saving change reads one hour off (in Europe/Rome `2025-03-30T01:30:00Z` reads 00:30); midnight UTC dates are not affected.
- `setTime` resets milliseconds to `0` in addition to the specified hours, minutes, and seconds.
