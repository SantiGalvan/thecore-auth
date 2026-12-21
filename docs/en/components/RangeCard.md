# RangeCard

> [Versione italiana](../../docs/it/components/RangeCard.md) | [Versión española](../../docs/es/components/RangeCard.md)

## Overview

`RangeCard` is a card with a title, a range slider and a save button, for any numeric setting. The current value is shown in a tooltip above the slider thumb and follows it as the user drags.

The component is controlled: the host app holds the value in its own state, receives every change through `onChange`, and persists the value it receives through `onSave` when the user presses the save button. The card animates in from below based on the `show` prop.

## Import

```jsx
import { RangeCard } from 'thecore-auth';
```

## Props

| Name | Type | Default | Required | Description |
|---|---|---|---|---|
| `title` | `string` | — | ✅ | Heading shown at the top of the card |
| `min` | `number` | — | ✅ | Minimum value of the slider |
| `max` | `number` | — | ✅ | Maximum value of the slider |
| `step` | `number` | — | ✅ | Step increment of the slider |
| `value` | `number` | — | ✅ | Current controlled value of the slider |
| `onChange` | `function` | — | ✅ | Called with the new value, as a number, when the user moves the slider |
| `onSave` | `function` | — | ✅ | Called with the current `value` when the user presses the save button |
| `saveLabel` | `string` | `"Salva"` | — | Text of the save button |
| `show` | `boolean` | — | ✅ | Controls the entrance animation: `true` makes the card visible, `false` hides it |
| `id` | `string` | — | — | `id` of the slider, so a `<label htmlFor>` of the host app can point at it |

## CSS Variables

| Variable | Default | Description |
|---|---|---|
| `--color-primary-accent` | `#f56907` | Accent color used for the slider thumb and track fill |
| `--color-save-button` | `#16A34A` | Background color of the save button |

## Usage

```jsx
import { useState } from 'react';
import { RangeCard } from 'thecore-auth';

function BrightnessSetting() {
  const [brightness, setBrightness] = useState(50);

  const handleSave = (value) => {
    // persist the chosen value, e.g. with a backend call
    console.log('Saving brightness:', value);
  };

  return (
    <RangeCard
      title="Brightness"
      min={0}
      max={100}
      step={5}
      value={brightness}
      onChange={setBrightness}
      onSave={handleSave}
      saveLabel="Save"
      show
    />
  );
}
```

## Notes

- `onChange` receives a `Number`, not the string of the native event: the host app state must accept a number.
- `onSave` receives the current `value` as its only argument; it does not receive the native event.
- The tooltip position is a percentage of the range, so it can drift slightly at the extreme ends of the slider because of the browser's thumb width.
- `RangeCard` replaces the SPOT RFID `CardInputRange`, which is deprecated and removed at 1.0.0 ([ADR 0016](../adr/0016-product-components-leave-at-1-0-0.md)).
