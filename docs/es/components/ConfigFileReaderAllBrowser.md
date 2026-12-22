# ConfigFileReaderAllBrowser

> [English](../../../docs/en/components/ConfigFileReaderAllBrowser.md) | [Versione italiana](../../it/components/ConfigFileReaderAllBrowser.md)

## Descripción general

`ConfigFileReaderAllBrowser` es un componente core que proporciona un selector de archivos cross-browser para un archivo `config.json`. A diferencia de [`ConfigFileReader`](./ConfigFileReader.md), renderiza un `<input type="file" accept=".json">` oculto y usa un `ref` para activarlo programáticamente al hacer clic en el botón visible — haciéndolo compatible con navegadores de escritorio y móviles estándar sin requerir un bridge nativo.

En iOS (iPad/iPhone/iPod), un mensaje de instrucción adicional guía al usuario a guardar el archivo en la app Archivos de iOS antes de seleccionarlo, sorteando las restricciones de acceso a archivos de iOS.

Soporta una animación de entrada opcional controlada por `isConfigPage` y `show`.

## Import

```jsx
import { ConfigFileReaderAllBrowser } from 'thecore-auth';
```

## Props

| Nombre | Tipo | Default | Requerido | Descripción |
|---|---|---|---|---|
| `handleFileChange` | `function` | — | ✅ | Handler `onChange` para el input file oculto. Recibe el `ChangeEvent` nativo. Usar `event.target.files[0]` para leer el archivo seleccionado. |
| `show` | `boolean` | — | — | Cuando `isConfigPage` es `true`, controla la animación de entrada: `true` → visible, `false` → oculto con desplazamiento hacia abajo. |
| `isConfigPage` | `boolean` | — | — | Habilita el comportamiento animado show/hide guiado por `show`. Cuando es `false`, el componente siempre es completamente visible sin animación. |
| `title` | `ReactNode` | "Seleziona il file **config.json** per recuperare le chiavi univoche del dispositivo" | — | Texto del encabezado. Acepta markup, p. ej. `<>Select the <strong>config.json</strong> file</>`. |
| `iosHint` | `ReactNode` | "Su iPhone/iPad: ricevi il file **config.json** e salvalo nell'app **File** prima di selezionarlo." | — | Mensaje guía mostrado solo en dispositivos iOS (véase Notas). |
| `buttonLabel` | `ReactNode` | "Seleziona file" | — | Texto del botón que abre el selector de archivos; también es su nombre accesible. |

## Variables CSS

Este componente no usa variables CSS específicas de SPOT RFID. Se aplican las variables de layout generales de la aplicación anfitriona.

## Uso

```jsx
import { ConfigFileReaderAllBrowser } from 'thecore-auth';

function ConfigPage({ isReady }) {
  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const config = JSON.parse(e.target.result);
        console.log('Loaded config:', config);
      } catch {
        console.error('Invalid JSON file');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div>
      <ConfigFileReaderAllBrowser
        isConfigPage={true}
        show={isReady}
        handleFileChange={handleFileChange}
      />
    </div>
  );
}
```

Con textos en otro idioma:

```jsx
<ConfigFileReaderAllBrowser
  handleFileChange={handleFileChange}
  title={<>Select the device <strong>config.json</strong></>}
  iosHint="On iPhone/iPad, save the file in the Files app first."
  buttonLabel="Choose file"
/>
```

## Notas

- La detección de iOS (`/iPad|iPhone|iPod/` en `navigator.userAgent`, o un user agent `Macintosh` con `navigator.maxTouchPoints > 1` — el iPad en modo escritorio que Safari en iPadOS 13+ usa por defecto) se ejecuta en el momento de la evaluación del módulo, no dentro del componente — no es reactiva a cambios del user-agent durante la sesión.
- El `<input type="file">` oculto acepta solo archivos `.json` (`accept=".json"`). La restricción del tipo de archivo la aplica la UI del navegador; `handleFileChange` debería igualmente validar el contenido del archivo.
- Cada clic en el botón vacía el input oculto antes de abrir el selector, así el usuario puede seleccionar de nuevo el mismo `config.json` (por ejemplo, tras corregir un archivo que la app host rechazó) y `handleFileChange` se sigue llamando. El evento que recibe el host no cambia.
- Usar este componente en lugar de [`ConfigFileReader`](./ConfigFileReader.md), que está obsoleto y se elimina en la 1.0.0.
- Para que el archivo seleccionado sea la configuración propia de este dispositivo, pásalo a `saveDeviceConfig` de `useConfig()` (`await saveDeviceConfig(event.target.files[0])`): consulta [Configuración del dispositivo](../contexts/ConfigProvider.md#configuración-del-dispositivo).
- El comportamiento de la animación es idéntico a `ConfigFileReader`: activo solo cuando `isConfigPage={true}`.
- Sin `title`, `iosHint` y `buttonLabel`, los textos son los italianos indicados arriba, sin cambios respecto a versiones anteriores.
