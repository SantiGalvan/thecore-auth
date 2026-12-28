# LoadingProvider / useLoading

> 🇬🇧 [English](../../contexts/LoadingProvider.md) | 🇪🇸 [Español](../../es/contexts/LoadingProvider.md)

## Panoramica

`LoadingProvider` gestisce un overlay di caricamento globale. Espone un flag booleano e helper per mostrare il loader immediatamente o per una durata fissa. Il componente renderizzato come overlay può essere sostituito a runtime tramite `setLoadingComponent`.

---

## Setup

Inserire `LoadingProvider` all'interno di `ConfigProvider`. Passare il proprio componente di caricamento personalizzato come `defaultComponent` per sovrascrivere il loader predefinito.

```jsx
import { ConfigProvider, LoadingProvider } from 'thecore-auth';
import MySpinner from './MySpinner';

function App() {
  return (
    <ConfigProvider>
      <LoadingProvider defaultComponent={<MySpinner />}>
        {/* la tua app */}
      </LoadingProvider>
    </ConfigProvider>
  );
}
```

Se `defaultComponent` è omesso, viene usato il loader integrato nella libreria: il [logo della pagina di login](../routing/PackageRoutes.md#schermata-di-caricamento) sulle rotte del pacchetto, uno spinner sulle tue rotte. Per avere lo spinner anche sulle rotte del pacchetto, vedi [Mantenere lo spinner](../routing/PackageRoutes.md#mantenere-lo-spinner).

---

## API dell'hook

```js
const loading = useLoading();
```

| Valore | Tipo | Descrizione |
|---|---|---|
| `isLoading` | `boolean` | Se l'overlay di caricamento è attualmente attivo |
| `setIsLoading` | `(value: boolean \| (prev: boolean) => boolean) => void` | Imposta direttamente lo stato di caricamento; annulla un timer `showLoadingFor` in sospeso |
| `loadingProps` | `object` | Props dello spinner; il [loader con il logo del login](../routing/PackageRoutes.md#schermata-di-caricamento), quello predefinito con `PackageRoutes`, le ignora |
| `setLoadingProps` | `(props: object) => void` | Aggiorna le props del componente di caricamento |
| `loadingComponent` | `ReactElement \| undefined` | Il componente attualmente renderizzato come loader |
| `setLoadingComponent` | `(component: ReactElement) => void` | Sostituisce il componente loader a runtime |
| `showLoadingFor` | `(duration?: number, props?: object) => void` | Mostra il loader per `duration` ms (default: 2000), poi lo nasconde automaticamente; chiamate sovrapposte lo mantengono fino all'ultima scadenza |

---

## Utilizzo

```jsx
import { useLoading } from 'thecore-auth';

function SaveButton({ onSave }) {
  const { isLoading, setIsLoading, showLoadingFor } = useLoading();

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await onSave();
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickAction = () => {
    // Mostra il loader per esattamente 1.5 secondi
    showLoadingFor(1500);
    performQuickAction();
  };

  return (
    <>
      <button onClick={handleSave} disabled={isLoading}>Salva</button>
      <button onClick={handleQuickAction}>Azione rapida</button>
    </>
  );
}
```

---

## Note

- `showLoadingFor` nasconde il loader tramite un unico timer interno e non lo nasconde mai in anticipo:
  - **Chiamate sovrapposte: vince l'ultima scadenza.** Ogni chiamata mantiene il loader attivo per almeno la propria `duration`. Una seconda chiamata che termina più tardi sposta la scomparsa alla propria scadenza; una seconda chiamata che termina prima mostra le proprie `props` ma lascia in vigore la scadenza precedente, più lontana.
  - **`setIsLoading` prende il controllo.** Qualsiasi chiamata a `setIsLoading` (`true`, `false` o una funzione di aggiornamento) annulla un timer `showLoadingFor` in sospeso, quindi il loader resta come impostato finché non lo si cambia di nuovo. Un `showLoadingFor` chiamato in seguito avvia un nuovo timer e nasconde il loader alla propria scadenza.
  - Il timer viene cancellato quando `LoadingProvider` viene smontato.
- `setIsLoading` mantiene la stessa identità tra i render, come un setter di `useState`, quindi è sicuro usarlo nelle liste di dipendenze degli effect.
- `loadingProps` viene azzerato a `{}` ad ogni chiamata di `showLoadingFor` (o impostato all'argomento `props` se fornito).
- `LoadingProvider` accetta `children` e `defaultComponent` come props. `defaultComponent` imposta il valore iniziale dello stato `loadingComponent`.
