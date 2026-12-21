# RangeCard

> [English](../../../docs/en/components/RangeCard.md) | [Versión española](../../es/components/RangeCard.md)

## Panoramica

`RangeCard` è una card con titolo, slider di tipo range e pulsante salva, per qualsiasi impostazione numerica. Il valore corrente è mostrato in un tooltip sopra il cursore dello slider e lo segue mentre l'utente trascina.

Il componente è controllato: l'app host mantiene il valore nel proprio stato, riceve ogni modifica tramite `onChange` e rende persistente il valore ricevuto tramite `onSave` quando l'utente preme il pulsante salva. La card si anima dal basso in base alla prop `show`.

## Import

```jsx
import { RangeCard } from 'thecore-auth';
```

## Props

| Nome | Tipo | Default | Obbligatorio | Descrizione |
|---|---|---|---|---|
| `title` | `string` | — | ✅ | Titolo mostrato in cima alla card |
| `min` | `number` | — | ✅ | Valore minimo dello slider |
| `max` | `number` | — | ✅ | Valore massimo dello slider |
| `step` | `number` | — | ✅ | Incremento del passo dello slider |
| `value` | `number` | — | ✅ | Valore controllato corrente dello slider |
| `onChange` | `function` | — | ✅ | Chiamata con il nuovo valore, come numero, quando l'utente sposta lo slider |
| `onSave` | `function` | — | ✅ | Chiamata con il `value` corrente quando l'utente preme il pulsante salva |
| `saveLabel` | `string` | `"Salva"` | — | Testo del pulsante salva |
| `show` | `boolean` | — | ✅ | Controlla l'animazione di ingresso: `true` rende la card visibile, `false` la nasconde |
| `id` | `string` | — | — | `id` dello slider, così una `<label htmlFor>` dell'app host può puntarvi |

## Variabili CSS

| Variabile | Default | Descrizione |
|---|---|---|
| `--color-primary-accent` | `#f56907` | Colore accent usato per il cursore e il riempimento del tracciato dello slider |
| `--color-save-button` | `#16A34A` | Colore di sfondo del pulsante salva |

## Utilizzo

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

## Note

- `onChange` riceve un `Number`, non la stringa dell'evento nativo: lo stato dell'app host deve accettare un numero.
- `onSave` riceve il `value` corrente come unico argomento; non riceve l'evento nativo.
- La posizione del tooltip è una percentuale del range, quindi può scartare leggermente agli estremi dello slider a causa della larghezza del cursore del browser.
- `RangeCard` sostituisce il `CardInputRange` di SPOT RFID, che è deprecato e viene rimosso alla 1.0.0 ([ADR 0016](../adr/0016-product-components-leave-at-1-0-0.md)).
