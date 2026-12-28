# Loading

> [English](../../../docs/en/components/Loading.md) | [Versión española](../../../docs/es/components/Loading.md)

## Panoramica

`Loading` è l'overlay di caricamento a schermo intero. È visibile finché resta montato, quindi montalo mentre `isLoading` è `true`. Non accetta props; tutta la configurazione proviene da `loadingProps` e `loadingComponent` esposti da `useLoading()`. Cosa mostra, in questo ordine:

1. `loadingComponent`, quando è impostato.
2. Dentro [`PackageRoutes`](../routing/PackageRoutes.md#schermata-di-caricamento), anche in un tuo `globalLayout`: il logo della pagina di login in un anello rotante.
3. Ovunque altro: uno spinner con un testo.

## Import

```js
import { Loading } from 'thecore-auth';
```

## Props

Questo componente **non accetta props**. Tutta la configurazione avviene tramite `LoadingContext`.

Con il logo si applicano solo `text` e `children`: compaiono sotto il logo, su uno sfondo scuro, e senza di essi viene mostrato solo il logo. Le altre `loadingProps` definiscono lo stile dello spinner e vengono ignorate.

| Valore del context | Tipo | Default | Descrizione |
|---|---|---|---|
| `loadingProps.spinner` | `boolean` | `true` | Se renderizzare l'icona spinner |
| `loadingProps.spinnerStyle` | `string` | `undefined` | Classi Tailwind aggiuntive aggiunte allo spinner |
| `loadingProps.text` | `string` | `'Caricamento...'` | Testo mostrato al centro dell'overlay, o sotto il logo (lì il default è solo per gli screen reader) |
| `loadingProps.textStyle` | `string` | `undefined` | Classi Tailwind aggiuntive aggiunte all'elemento testo |
| `loadingProps.children` | `ReactNode` | `undefined` | Nodo custom renderizzato al posto del testo. Sotto il logo il suo colore del testo predefinito è il bianco |
| `loadingProps.containerStyle` | `string` | `undefined` | Classi Tailwind aggiuntive aggiunte al container overlay |
| `loadingProps.overrideStyle` | `object` | `{}` | Override delle classi per slot: `container`, `spinner`, `text` |
| `loadingComponent` | `ReactNode` | `undefined` | Se impostato, sostituisce l'intera UI predefinita |

## Variabili CSS

| Variabile | Default | Descrizione |
|---|---|---|
| `--color-loading-bg` | `#4B556366` | Colore di sfondo dell'overlay a schermo intero con lo spinner; `#4B5563CC` con [`accessibleLogin`](../pages/Login.md#login-accessibile), mentre la pagina di login è aperta |
| `--color-spinner` | `#fff` | Colore dell'icona spinner |

## Utilizzo

```jsx
import { LoadingProvider, useLoading, Loading } from 'thecore-auth';

function App({ children }) {
  return (
    <LoadingProvider>
      <AppContent>{children}</AppContent>
      {/* L'overlay di caricamento sta a livello root così copre tutto */}
      <LoadingOverlay />
    </LoadingProvider>
  );
}

function LoadingOverlay() {
  const { isLoading } = useLoading();
  return isLoading && <Loading />;
}

// Attiva il loading da qualsiasi componente nell'albero
function DataFetcher() {
  const { setIsLoading, setLoadingProps } = useLoading();

  async function fetchData() {
    setLoadingProps({ text: 'Recupero dati…', spinner: true });
    setIsLoading(true);
    await api.getData();
    setIsLoading(false);
  }

  return <button onClick={fetchData}>Carica</button>;
}
```

## Note

- L'overlay ha `role="status"`, anche con `overrideStyle`, quindi gli screen reader ne annunciano il testo. L'icona spinner è nascosta agli screen reader. Un `loadingComponent` viene renderizzato così com'è: aggiungi tu il ruolo.
- Le chiavi slot di `overrideStyle` sono: `container`, `spinner`, `text`. Quando una chiave è impostata, l'intera stringa di classi predefinita viene sostituita.
- Le classi extra passate tramite `spinnerStyle`, `textStyle` e `containerStyle` vengono **aggiunte** ai default, mentre `overrideStyle` li **sostituisce**.
- `loadingComponent` ha precedenza su tutta la configurazione: quando è un ReactNode non null, spinner e testo non vengono mai renderizzati.
- Il logo svanisce in fade-out al termine di un caricamento solo in `DefaultLayout`, che lo tiene montato: `isLoading && <Loading />` lo rimuove subito.
- Posiziona `<Loading />` nella root del tuo albero di componenti per garantire che l'overlay fisso copra l'intero viewport.
