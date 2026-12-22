# ConfigFileReaderAllBrowser

> [Versione italiana](../../docs/it/components/ConfigFileReaderAllBrowser.md) | [Versión española](../../docs/es/components/ConfigFileReaderAllBrowser.md)

## Overview

`ConfigFileReaderAllBrowser` is a core component that provides a cross-browser file selector for a `config.json` file. Unlike [`ConfigFileReader`](./ConfigFileReader.md), it renders a hidden `<input type="file" accept=".json">` and uses a `ref` to trigger it programmatically when the visible button is clicked — making it compatible with standard desktop and mobile browsers without requiring a native bridge.

On iOS (iPad/iPhone/iPod), an additional instructional message guides the user to save the file to the iOS Files app before selecting it, working around the iOS file-access restrictions.

The component supports an optional entrance animation controlled by `isConfigPage` and `show`.

## Import

```jsx
import { ConfigFileReaderAllBrowser } from 'thecore-auth';
```

## Props

| Name | Type | Default | Required | Description |
|---|---|---|---|---|
| `handleFileChange` | `function` | — | ✅ | `onChange` handler for the hidden file input. Receives the native `ChangeEvent`. Use `event.target.files[0]` to read the selected file. |
| `show` | `boolean` | — | — | When `isConfigPage` is `true`, controls the entrance animation: `true` → visible, `false` → hidden with downward offset. |
| `isConfigPage` | `boolean` | — | — | Enables the animated show/hide behavior driven by `show`. When `false`, the component is always fully visible without animation. |
| `title` | `ReactNode` | "Seleziona il file **config.json** per recuperare le chiavi univoche del dispositivo" | — | Heading text. Accepts markup, e.g. `<>Select the <strong>config.json</strong> file</>`. |
| `iosHint` | `ReactNode` | "Su iPhone/iPad: ricevi il file **config.json** e salvalo nell'app **File** prima di selezionarlo." | — | Hint shown only on iOS devices (see Notes). |
| `buttonLabel` | `ReactNode` | "Seleziona file" | — | Text of the button that opens the file picker; also its accessible name. |

## CSS Variables

This component does not use SPOT RFID-specific CSS variables. General layout variables from the host application apply.

## Usage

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

With texts in another language:

```jsx
<ConfigFileReaderAllBrowser
  handleFileChange={handleFileChange}
  title={<>Select the device <strong>config.json</strong></>}
  iosHint="On iPhone/iPad, save the file in the Files app first."
  buttonLabel="Choose file"
/>
```

## Notes

- The iOS detection (`/iPad|iPhone|iPod/` in `navigator.userAgent`, or a `Macintosh` user agent with `navigator.maxTouchPoints > 1` — the iPad in desktop mode that iPadOS 13+ Safari uses by default) runs at module evaluation time, not inside the component — it is not reactive to user-agent changes during the session.
- The hidden `<input type="file">` accepts only `.json` files (`accept=".json"`). The file-type restriction is enforced by the browser UI; `handleFileChange` should still validate the file contents.
- Each click on the button clears the hidden input before opening the picker, so the user can pick the same `config.json` again (e.g. after fixing a file the host app rejected) and `handleFileChange` still fires. The event the host receives is unchanged.
- Use this component instead of [`ConfigFileReader`](./ConfigFileReader.md), which is deprecated and removed in 1.0.0.
- To make the picked file this device's own configuration, pass it to `saveDeviceConfig` from `useConfig()` (`await saveDeviceConfig(event.target.files[0])`): see [Device config](../contexts/ConfigProvider.md#device-config).
- The animation behavior is identical to `ConfigFileReader`: active only when `isConfigPage={true}`.
- Without `title`, `iosHint` and `buttonLabel` the texts are the Italian ones above, unchanged from earlier versions.
