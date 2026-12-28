# PackageRoutes

> [English](../../routing/PackageRoutes.md) | [Español](../../es/routing/PackageRoutes.md)

## Panoramica

`PackageRoutes` è il punto di ingresso principale del pacchetto `thecore-auth`. Monta l'intero albero di routing — rotte pubbliche, rotte private protette e lo shell di layout — in un unico `<Routes>`. Internamente:

- legge le rotte pubbliche e private iniettate da `RouteContext`
- legge la configurazione runtime da `ConfigContext`
- imposta il favicon del browser tramite la prop `pathImg`
- aggiorna il `<title>` della pagina tramite `UsePageTitle`
- costruisce il layer di layout (`DefaultLayout`, un elemento custom, o `null`)
- avvolge le rotte private con `AuthPage` e provider aggiuntivi opzionali
- mostra `ErrorPage` su un URL che non corrisponde a nessuna rotta

## Import

```js
import { PackageRoutes } from 'thecore-auth';
```

## Props

| Nome | Tipo | Default | Richiesto | Descrizione |
|------|------|---------|-----------|-------------|
| `logoImg` | `React.ComponentType` | SVG integrato | No | Logo SVG renderizzato nella pagina di login e nella [schermata di caricamento](#schermata-di-caricamento) |
| `loginProps` | `object` | `undefined` | No | Props passate a [`Login`](../pages/Login.md#props) sulla rotta `/`: opzioni grafiche e `AutoLoginFallback`. Un `Logo` al suo interno viene ignorato: il logo arriva da `logoImg` |
| `loaderProps` | `object` | `undefined` | No | Aspetto della [schermata di caricamento](#schermata-di-caricamento): le props di [`Loader`](../components/Loader.md#props) |
| `pathImg` | `string` | Icona MyWarehouse del pacchetto (inclusa come data URI) | No | URL scritto su `<link rel="icon">` al mount; saltato quando la pagina host non ha tale link |
| `firstPrivateElement` | `ReactElement` | `<Dashboard />` | No | Componente renderizzato alla prima rotta privata |
| `globalLayout` | `ReactElement \| 'none'` | `DefaultLayout` | No | Override dello shell di layout. Passa `'none'` per rimuoverlo |
| `isMain` | `boolean` | `true` | No | Passato a `DefaultLayout`. Avvolge l'outlet in `<main>` se `true` |
| `headerComponent` | `ReactElement` | `null` | No | Header renderizzato sopra l'outlet |
| `showHeaderOnLogin` | `boolean` | `false` | No | Mostra l'header nella pagina di login (`/`) |
| `headerExcludedRoutes` | `string[]` | `[]` | No | Pattern di rotte in cui l'header viene nascosto |
| `footerComponent` | `ReactElement` | `null` | No | Footer renderizzato sotto l'outlet |
| `showFooterOnLogin` | `boolean` | `false` | No | Mostra il footer nella pagina di login |
| `footerExcludedRoutes` | `string[]` | `[]` | No | Pattern di rotte in cui il footer viene nascosto |
| `privateProvider` | `ReactElement` | `undefined` | No | Provider aggiuntivo che avvolge l'outlet privato (strato più esterno) |
| `customProvider` | `ReactElement` | `undefined` | No | Provider aggiuntivo che avvolge `AuthPage` (strato interno) |
| `promptComponent` | `ReactElement` | `null` | No | Componente prompt di installazione PWA, renderizzato quando `pwa.customPrompt` è abilitato nella config |

## Utilizzo

```jsx
import { PackageRoutes } from 'thecore-auth';
import AppHeader from './components/AppHeader';
import AppFooter from './components/AppFooter';
import HomeDashboard from './pages/HomeDashboard';
import Logo from './assets/logo.svg?react';

function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      pathImg="/assets/logo.svg"
      firstPrivateElement={<HomeDashboard />}
      headerComponent={<AppHeader />}
      showHeaderOnLogin={false}
      headerExcludedRoutes={['/maintenance']}
      footerComponent={<AppFooter />}
      showFooterOnLogin={false}
    />
  );
}

export default App;
```

### Opzioni della pagina di login

`loginProps` cambia sfondo, card e layout della pagina di login senza che tu debba dichiarare una tua rotta. I valori sono in [Opzioni grafiche](../pages/Login.md#opzioni-grafiche).

```jsx
<PackageRoutes
  logoImg={Logo}
  loginProps={{
    backgroundSrc: '/images/warehouse.jpg',
    cardVariant: 'glass',
    AutoLoginFallback: MyAutoLoginError,
  }}
/>
```

### Schermata di caricamento

Ogni caricamento a schermo intero (login, autologin, `setIsLoading`, `showLoadingFor`) mostra `logoImg` in un anello rotante, senza dover passare nulla. Il logo riempie l'anello ed è ritagliato a cerchio: rende al meglio un logo quadrato con un po' di margine attorno al disegno, mentre le punte di uno largo vengono leggermente tagliate. Un PNG non viene mai distorto; un SVG deve avere un `viewBox`. Nel layout predefinito il loader svanisce in fade-out al termine del caricamento, e nel frattempo la pagina sottostante è visibile e riceve i clic.

`loaderProps` ne cambia l'aspetto. Accetta le props di [`Loader`](../components/Loader.md#props), con due default propri, presi dall'icona del pacchetto: otto gradienti tenui dal rosso al giallo, su bianco, e un anello arancione (`#f56907`). Con un logo di altri colori, passa gradienti che vi si accordino: `gradients` sostituisce la lista, `moreGradients` la estende, e a ogni caricamento della pagina ne viene scelto uno a caso. `Logo` sostituisce `logoImg`.

```jsx
<PackageRoutes
  logoImg={Logo}
  loaderProps={{
    spinnerColor: '#60A5FA',
    gradients: [
      'bg-gradient-to-br from-blue-500 via-blue-400 to-blue-200',
      'bg-gradient-to-br from-cyan-200 via-blue-300 to-blue-500',
    ],
  }}
/>
```

Un gradiente con colori trasparenti ha bisogno di una base, come `bg-white`, altrimenti la pagina traspare.

- `text` o `children` delle loading props compaiono sotto il logo. Le opzioni che definiscono lo stile dello spinner (`spinner`, `spinnerStyle`, `textStyle`, `containerStyle`, `overrideStyle`) vengono ignorate.
- Un tuo componente di caricamento, fornito come `defaultComponent` di `LoadingProvider` o con `setLoadingComponent`, prevale sempre.
- Con `globalLayout="none"` il pacchetto mostra il loader solo durante l'autologin; una pagina può comunque renderizzare [`Loading`](../components/Loading.md). Lì, e in un tuo layout che renderizza `Loading`, sparisce senza il fade-out.

### Mantenere lo spinner

Passa lo spinner come tuo componente di caricamento. Questo ha l'aspetto di quello che il pacchetto mostra sulle tue rotte, e segue tutte le opzioni delle loading props:

```jsx
import { LoadingProvider, LoadingComponent, useLoading } from 'thecore-auth';

const SpinnerLoading = () => {
  const { loadingProps } = useLoading();
  const { containerStyle = '', spinnerStyle = '', textStyle = '', overrideStyle } = loadingProps;

  return (
    <LoadingComponent
      {...loadingProps}
      overrideStyle={{
        container: `fixed top-0 bottom-0 left-0 right-0 flex items-center justify-center bg-loading-bg z-[999] ${containerStyle}`,
        spinner: `text-[20rem] relative animate-spin text-spinner ${spinnerStyle}`,
        text: `text-white text-2xl select-none absolute ${textStyle}`,
        ...overrideStyle,
      }}
    />
  );
};

<LoadingProvider defaultComponent={<SpinnerLoading />}>{/* la tua app */}</LoadingProvider>
```

Non passare direttamente `<Loading />`: renderizzerebbe se stesso all'infinito.

### Con provider personalizzati

```jsx
import { ThemeProvider } from './contexts/ThemeContext';
import { PermissionProvider } from './contexts/PermissionContext';

function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      privateProvider={<ThemeProvider />}
      customProvider={<PermissionProvider />}
      firstPrivateElement={<HomeDashboard />}
    />
  );
}
```

L'ordine di annidamento per le rotte private è:
`privateProvider > customProvider > AuthPage > Outlet`

## Note

- `PackageRoutes` deve essere renderizzato all'interno di un `<BrowserRouter>` React Router (o equivalente) e all'interno dello stack di contesti di `thecore-auth` (vedi `ConfigProvider`, `AuthProvider`, ecc.).
- L'albero delle rotte pubbliche è radicato a `"/"`. Quello privato è radicato a `firstPrivatePath` (da `ConfigContext`) con il segmento `:id` finale.
- Un URL che non corrisponde a nessuna rotta mostra `ErrorPage` con il messaggio "Pagina non trovata", all'interno del layout, a qualsiasi utente, autenticato o meno. Una rotta `"*"` propria dell'app host, pubblica o privata, ha la precedenza.
- Il favicon viene aggiornato solo se l'`index.html` della pagina host dichiara un `<link rel="icon">`; in sua assenza le rotte vengono renderizzate normalmente e nessun link viene aggiunto. Un `pathImg` vuoto mantiene il favicon della pagina host. Senza `pathImg`, il favicon è l'icona MyWarehouse del pacchetto, incorporata nel bundle come data URI: l'app host non ha bisogno di una copia del file.
- La rotta index mostra sempre `Login`; cambiane l'aspetto con `loginProps`.
- `globalLayout="none"` disabilita `Loading` (tranne durante l'autologin), `Alert`, `Modal` e `Toaster` a meno che non li cablii tu stesso.
