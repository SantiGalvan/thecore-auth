# useToast

> [English](../../../docs/en/hooks/useToast.md) | [Versione italiana](../../it/hooks/useToast.md)

## Descripción general

`useToast` proporciona una interfaz tipada alrededor de la librería de notificaciones [Sileo](https://github.com/sileo-js/sileo). Expone una función por cada variante de toast — `success`, `error`, `info`, `warning` y `promise` — para que los componentes puedan mostrar mensajes de feedback sin importar Sileo directamente.

## Importación

```js
import { useToast } from 'thecore-auth';
```

## Parámetros

Este hook no acepta parámetros.

## Valor de retorno

| Clave | Tipo | Descripción |
|-------|------|-------------|
| `success` | `(title: string, description?: string) => void` | Muestra un toast verde de éxito. |
| `error` | `(title: string, description?: string) => void` | Muestra un toast rojo de error. |
| `info` | `(title: string, description?: string) => void` | Muestra un toast azul informativo. |
| `warning` | `(title: string, description?: string) => void` | Muestra un toast naranja de advertencia. |
| `promise` | `(promise: Promise \| () => Promise, messages: object) => Promise` | Muestra un toast de carga que transiciona a éxito o error según el resultado de la promise. Devuelve una promise que se resuelve con el resultado original, también cuando el toast no puede mostrarse. |

### Mensajes de `promise`

| Clave | Valores aceptados |
|-------|-------------------|
| `loading` | Una cadena (el título del toast) o un objeto Sileo `{ title, icon }`. |
| `success` | Una cadena, un objeto de opciones de Sileo (`{ title, description, ... }`) o una función `(data) => string \| object`. |
| `error` | Una cadena, un objeto de opciones de Sileo o una función `(err) => string \| object`. |

Una cadena simple, también cuando la devuelve una función, se convierte en el título del toast (`'Saved'` equivale a `{ title: 'Saved' }`). Las demás claves de `messages` (`action`, `position`) se pasan a Sileo sin cambios.

## Uso

```jsx
import { useToast } from 'thecore-auth';

function SaveButton({ onSave }) {
  const toast = useToast();

  const handleClick = async () => {
    try {
      await toast.promise(
        onSave(),
        {
          loading: 'Guardando...',
          success: { title: 'Guardado', description: 'Los cambios se guardaron correctamente.' },
          error:   { title: 'Error',    description: 'No se pudo guardar. Inténtalo de nuevo.' },
        }
      );
    } catch {
      toast.error('Error inesperado', 'Por favor contacta con soporte.');
    }
  };

  return <button onClick={handleClick}>Guardar</button>;
}

// Simple feedback example
function DeleteButton({ onDelete }) {
  const { success, error } = useToast();

  const handleDelete = async () => {
    try {
      await onDelete();
      success('Eliminado', 'El elemento se eliminó correctamente.');
    } catch {
      error('Error al eliminar', 'El elemento no pudo eliminarse.');
    }
  };

  return <button onClick={handleDelete}>Eliminar</button>;
}
```

## Notas

- **Carga bajo demanda.** La librería Sileo no forma parte del JavaScript inicial de tu app: el primer toast la carga, en un chunk propio, y el toast aparece cuando la carga ha terminado. Cuando la instalación habilita los toasts (`sileoToastEnabled: true`), `DefaultLayout` inicia la carga al arrancar. Tu bundler debe dividir los imports dinámicos (Vite y webpack lo hacen).
- **PWA:** el chunk de los toasts es un chunk normal de tu build. Asegúrate de que tu service worker lo precachee, como hace con cualquier otro chunk (`vite-plugin-pwa` lo hace por defecto); de lo contrario, los toasts no se mostrarán sin conexión hasta que esté en caché.
- **Carga fallida.** Si el chunk no puede cargarse (p. ej. un error de red), el toast se descarta y se registra un único `console.warn` por cada carga fallida. El siguiente toast vuelve a intentar cargar el chunk. `promise` se resuelve de todos modos con el resultado original.
- Los toasts los dibuja `DefaultLayout`, que monta el viewport de toasts una vez cargada la librería. `useToast` solo envuelve la API imperativa — no monta el viewport.
- El método `promise` envuelve `sileo.promise`: los objetos y las funciones siguen la documentación de Sileo, y `useToast` además convierte las cadenas simples en `{ title }` (Sileo por sí solo las ignora).
- Todas las funciones devueltas se recrean en cada render (sin `useCallback`). Si se pasan como props o se usan en dependencias de `useEffect`, memoizar en el sitio de llamada si es necesario.
