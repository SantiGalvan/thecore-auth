# RangeCard

> [English](../../../docs/en/components/RangeCard.md) | [Versione italiana](../../it/components/RangeCard.md)

## Descripción general

`RangeCard` es una card con título, un slider de tipo range y un botón guardar, para cualquier ajuste numérico. El valor actual se muestra en un tooltip sobre el cursor del slider y lo sigue mientras el usuario arrastra.

El componente es controlado: la app host mantiene el valor en su propio estado, recibe cada cambio mediante `onChange` y persiste el valor recibido mediante `onSave` cuando el usuario pulsa el botón guardar. La card se anima desde abajo en función de la prop `show`.

## Import

```jsx
import { RangeCard } from 'thecore-auth';
```

## Props

| Nombre | Tipo | Default | Requerido | Descripción |
|---|---|---|---|---|
| `title` | `string` | — | ✅ | Título mostrado en la parte superior de la card |
| `min` | `number` | — | ✅ | Valor mínimo del slider |
| `max` | `number` | — | ✅ | Valor máximo del slider |
| `step` | `number` | — | ✅ | Incremento del paso del slider |
| `value` | `number` | — | ✅ | Valor controlado actual del slider |
| `onChange` | `function` | — | ✅ | Llamada con el nuevo valor, como número, cuando el usuario mueve el slider |
| `onSave` | `function` | — | ✅ | Llamada con el `value` actual cuando el usuario pulsa el botón guardar |
| `saveLabel` | `string` | `"Salva"` | — | Texto del botón guardar |
| `show` | `boolean` | — | ✅ | Controla la animación de entrada: `true` hace visible la card, `false` la oculta |
| `id` | `string` | — | — | `id` del slider, para que una `<label htmlFor>` de la app host pueda apuntar a él |

## Variables CSS

| Variable | Default | Descripción |
|---|---|---|
| `--color-primary-accent` | `#f56907` | Color accent usado para el cursor y el relleno del track del slider |
| `--color-save-button` | `#16A34A` | Color de fondo del botón guardar |

## Uso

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

## Notas

- `onChange` recibe un `Number`, no la cadena del evento nativo: el estado de la app host debe aceptar un número.
- `onSave` recibe el `value` actual como único argumento; no recibe el evento nativo.
- La posición del tooltip es un porcentaje del rango, por lo que puede desviarse ligeramente en los extremos del slider debido al ancho del cursor del navegador.
- `RangeCard` sustituye al `CardInputRange` de SPOT RFID, que está deprecado y se elimina en la 1.0.0 ([ADR 0016](../../en/adr/0016-product-components-leave-at-1-0-0.md)).
