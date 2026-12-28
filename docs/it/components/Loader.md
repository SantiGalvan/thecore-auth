# Loader

> [English](../../../docs/en/components/Loader.md) | [Versión española](../../../docs/es/components/Loader.md)

## Panoramica

`Loader` è un overlay animato a schermo intero mostrato durante il caricamento iniziale dell'app. Legge `isLoading` da `LoadingContext` e `customLoginTimeout` da `ConfigContext`. L'overlay appare in fade-in all'inizio del caricamento e svanisce in fade-out (300 ms) al termine; terminato il fade-out, l'overlay viene rimosso dalla pagina, quindi non la copre più. Finché non c'è nulla in caricamento, `Loader` non renderizza nulla. Mentre è in corso l'autologin, è visibile nella pagina di login anche se `isLoading` è false, quando è il componente di caricamento di `LoadingProvider` (`defaultComponent` o `setLoadingComponent`), anche all'interno di un tuo componente. Gli screen reader lo annunciano. Ad ogni mount viene scelto un gradiente casuale da una palette predefinita; la palette può essere sostituita o estesa tramite props.

Sulle rotte predefinite non serve montarlo: [`PackageRoutes`](../routing/PackageRoutes.md#schermata-di-caricamento) lo mostra già come schermata di caricamento, con il logo della pagina di login.

## Import

```js
import { Loader } from 'thecore-auth';
```

## Props

| Nome | Tipo | Default | Obbligatorio | Descrizione |
|---|---|---|---|---|
| `gradients` | `string[]` | `undefined` | No | Sostituisce l'intera lista di gradienti predefinita. Se omesso, viene usata la palette di default (più `moreGradients`) |
| `moreGradients` | `string[]` | `undefined` | No | Classi gradiente Tailwind aggiuntive aggiunte alla lista predefinita |
| `containerSize` | `string` | `undefined` | No | Classi Tailwind di dimensione passate al container interno di `LogoLoader`. Se omesso, il logo loader è di 420px, o più piccolo su schermi stretti e bassi (al massimo il 90% della larghezza e dell'altezza) |
| `overlayStyle` | `string` | `undefined` | No | Sostituisce le classi di posizionamento predefinite dell'overlay (`fixed top-0 … flex items-center justify-center z-999 transition-opacity duration-300`) |
| `NewLogoLoader` | `ComponentType` | `undefined` | No | Componente custom renderizzato al posto di `LogoLoader`. Porta con sé il proprio testo per gli screen reader, se ne ha uno |
| `Logo` | `ComponentType` | `undefined` | No | Componente SVG/immagine passato a `LogoLoader` come logo centrale |
| `spinnerColor` | `string` | `'#60A5FA'` | No | Colore del tratto dell'anello SVG in `LogoLoader` |
| `text` | `string` | `undefined` | No | Testo sotto il logo, in un colore scuro; sugli schermi bassi il logo loader si rimpicciolisce per fargli spazio. Sostituisce il testo per gli screen reader |

## Variabili CSS

`Loader` non usa variabili CSS. L'animazione fade si basa sulle utility Tailwind di opacità e l'animazione dell'anello SVG è definita in `src/css/loader.css`:

| Classe | Animazione |
|---|---|
| `animate-spin-slow` | Rotazione 360°, 2.2 s, lineare, infinita |

Quando l'utente chiede il movimento ridotto (`prefers-reduced-motion: reduce`), l'anello resta fermo e il logo pulsa lentamente in opacità.

## Accessibilità

- L'overlay ha `role="status"` e, senza `text`, un testo "Caricamento..." solo per gli screen reader; il logo e l'anello sono nascosti agli screen reader.
- Con `NewLogoLoader` il ruolo resta, ma non viene aggiunto alcun testo: inseriscine uno nel tuo componente se non ne mostra.

## Utilizzo

```jsx
import { Loader } from 'thecore-auth';
import MyLogo from './assets/MyLogo.svg?react';

// Posiziona una volta nella root dell'app, dentro LoadingProvider
function App({ children }) {
  return (
    <LoadingProvider>
      <Loader
        Logo={MyLogo}
        spinnerColor="#6366f1"
        containerSize="h-[300px] w-[300px]"
        moreGradients={[
          'bg-gradient-to-br from-indigo-500 via-purple-400 to-pink-300',
        ]}
      />
      {children}
    </LoadingProvider>
  );
}
```

### Sostituire l'intera area logo

```jsx
function CustomSpinner() {
  return <div className="h-20 w-20 rounded-full border-4 border-white animate-spin" />;
}

<Loader NewLogoLoader={CustomSpinner} />
```

### Estendere la palette dei gradienti

```jsx
<Loader
  moreGradients={[
    'bg-gradient-to-br from-rose-400 via-orange-300 to-yellow-200',
    'bg-gradient-to-br from-teal-300 via-cyan-400 to-sky-500',
  ]}
  Logo={MyLogo}
/>
```

## Note

- Il gradiente viene scelto casualmente al mount tramite `Math.random()` — ogni ricarica della pagina può mostrare un gradiente diverso.
- La durata del fade-out (300 ms) è hardcoded: l'overlay viene rimosso dalla pagina 300 ms dopo la fine del caricamento, qualunque transizione imposti `overlayStyle`. Una transizione più lunga in `overlayStyle` viene interrotta a 300 ms; una più breve termina prima che l'overlay venga rimosso.
- Poiché `Loader` non renderizza nulla finché non c'è nulla in caricamento, può restare montato nella root dell'app, senza il guard `isLoading && <Loader />`; un guard lo rimuove subito, senza il fade-out, e lo nasconde anche durante l'autologin, che non attiva `isLoading`.
- Durante il fade-out l'overlay non riceve più i clic: arrivano alla pagina sottostante.
- Il logo riempie l'anello ed è ritagliato a cerchio. La palette e l'anello blu sono i default di `Loader` usato direttamente; la schermata di caricamento di `PackageRoutes` ne ha [di caldi](../routing/PackageRoutes.md#schermata-di-caricamento).
- `Loader` è pensato per il flusso di caricamento iniziale di autenticazione/login. Per spinner in-page usa `Loading` o `LoadingComponent`.
- `customLoginTimeout` da `ConfigContext` è elencato come dipendenza dell'effect per permettere all'app host di resettare il ciclo del loader; non controlla direttamente il timeout.
