# AlertProvider / useAlert

> 🇬🇧 [English](../../contexts/AlertProvider.md) | 🇮🇹 [Italiano](../../it/contexts/AlertProvider.md)

## Descripción general

`AlertProvider` gestiona las notificaciones dentro de la aplicación. En escritorio renderiza un banner de alerta; en móvil/tablet usa notificaciones toast de Sileo (cuando `sileoToastEnabled: true` en config). Se admiten cuatro tipos de severidad: `danger`, `info`, `success`, `warning`.

---

## Configuración

Colocar `AlertProvider` dentro de `ConfigProvider` (lee `sileoToastEnabled` y `customDeviceType` de config).

```jsx
import { ConfigProvider, AlertProvider } from 'thecore-auth';

function App() {
  return (
    <ConfigProvider>
      <AlertProvider>
        {/* tu app */}
      </AlertProvider>
    </ConfigProvider>
  );
}
```

Para mostrar el banner de alerta, renderizar el componente `Alert` (de `thecore-auth`) en algún punto del layout — típicamente en el nivel superior dentro de `AlertProvider`. `PackageRoutes` lo hace por ti a través de `DefaultLayout`; si tu app declara sus propias rutas, ver [DefaultLayout — Uso de rutas propias](../layouts/DefaultLayout.md#uso-de-rutas-propias).

---

## API del hook

```js
const alert = useAlert();
```

| Valor | Tipo | Descripción |
|---|---|---|
| `showAlert` | `boolean` | Si el banner de alerta está actualmente visible |
| `setShowAlert` | `(value: boolean) => void` | Muestra u oculta manualmente el banner |
| `typeAlert` | `'danger' \| 'info' \| 'success' \| 'warning'` | Severidad de la alerta actual |
| `setTypeAlert` | `(type: string) => void` | Sobreescribe el tipo de alerta directamente |
| `messageAlert` | `string` | Texto del mensaje de alerta actual |
| `setMessageAlert` | `(message: string) => void` | Sobreescribe el mensaje directamente |
| `alertConfig` | `Record<string, object>` | Mapas de clases Tailwind para cada tipo de alerta (colores, hover, ring, progress) |
| `getIcon` | `(type: string) => ReactElement` | Devuelve el componente icono para el tipo de alerta dado |
| `closeAlert` | `() => void` | Oculta el banner de alerta (establece `showAlert` a `false`) |
| `activeAlert` | `(type, message, customType?) => void` | Activa una alerta — usa toast Sileo en móvil/tablet, banner en escritorio |

### Parámetros de `activeAlert`

| Parámetro | Tipo | Descripción |
|---|---|---|
| `type` | `'danger' \| 'info' \| 'success' \| 'warning'` | Severidad de la alerta |
| `message` | `string` | El texto a mostrar |
| `customType` | `any` (opcional) | Si es truthy, fuerza el banner incluso en móvil (bypasa Sileo) |

---

## Uso

```jsx
import { useAlert } from 'thecore-auth';

function DeleteButton({ onDelete }) {
  const { activeAlert } = useAlert();

  const handleDelete = async () => {
    try {
      await onDelete();
      activeAlert('success', 'Elemento eliminado correctamente');
    } catch {
      activeAlert('danger', 'No se pudo eliminar el elemento');
    }
  };

  return <button onClick={handleDelete}>Eliminar</button>;
}
```

---

## Notas

- En móvil y tablet, cuando `sileoToastEnabled: true`, `activeAlert` envía un toast Sileo en lugar del banner — `showAlert` nunca se establece a `true` en este flujo.
- La librería de toasts y la detección de dispositivo se cargan bajo demanda, fuera del chunk inicial de la app host. Una alerta generada antes de que se hayan cargado las espera y luego se muestra como toast; si no se pueden cargar, se muestra como banner, de modo que ninguna alerta se pierde. Las alertas se muestran en el orden en que se generaron.
- `customDeviceType` en config sobreescribe el tipo de dispositivo detectado automáticamente. Útil para forzar comportamiento de escritorio en entornos híbridos. Cuando está definido, la detección de dispositivo no se carga.
- `activeAlert` resetea `showAlert` a `false` antes de establecer la nueva alerta (mediante un `setTimeout` de 50 ms) para forzar un re-render incluso cuando el mismo mensaje se activa dos veces seguidas.
- `closeAlert` siempre establece `showAlert` a `false`: llamarlo cuando no hay ninguna alerta visible no hace nada.
