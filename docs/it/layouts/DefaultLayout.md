# DefaultLayout

> [English](../../layouts/DefaultLayout.md) | [Español](../../es/layouts/DefaultLayout.md)

## Panoramica

`DefaultLayout` è lo shell di layout renderizzato intorno a ogni rotta in `PackageRoutes`. Stratifica la seguente infrastruttura UI sopra e sotto l'outlet di rotta:

- **Prompt di installazione PWA** — renderizzato quando `pwa.customPrompt` è abilitato in `ConfigContext`
- **Overlay di caricamento** — gestito da `LoadingContext`: dentro `PackageRoutes` il [logo della pagina di login](../routing/PackageRoutes.md#schermata-di-caricamento), che svanisce in fade-out sopra la pagina, e con le tue rotte uno spinner
- **Banner alert** — gestito da `AlertContext`
- **Sileo Toaster** — notifiche toast configurate tramite `sileoToastConfig` in `ConfigContext`, montato una volta caricata la libreria dei toast (vedi Note)
- **Modal** — gestita da `ModalContext`
- **Header / footer opzionali** — mostrati o nascosti per rotta tramite le prop di esclusione

## Import

```js
import { DefaultLayout } from 'thecore-auth';
```

`DefaultLayout` viene usato automaticamente da `PackageRoutes`. Importalo direttamente quando costruisci un albero di layout personalizzato o quando la tua app dichiara le proprie rotte (vedi [Usare le proprie rotte](#usare-le-proprie-rotte)).

## Props

| Nome | Tipo | Default | Richiesto | Descrizione |
|------|------|---------|-----------|-------------|
| `isMain` | `boolean` | `true` | No | Se `true`, avvolge l'outlet in `<main>` e lo nasconde mentre l'overlay di caricamento è attivo |
| `headerComponent` | `ReactElement` | `null` | No | Elemento header renderizzato sopra l'outlet |
| `showHeaderOnLogin` | `boolean` | `false` | No | Mostra l'header sulla rotta di login (`"/"`) |
| `headerExcludedRoutes` | `string[]` | `[]` | No | Pattern di rotte (formato `matchPath` di React Router) in cui l'header viene soppresso |
| `footerComponent` | `ReactElement` | `null` | No | Elemento footer renderizzato sotto l'outlet |
| `showFooterOnLogin` | `boolean` | `false` | No | Mostra il footer sulla rotta di login |
| `footerExcludedRoutes` | `string[]` | `[]` | No | Pattern di rotte in cui il footer viene soppresso |
| `promptComponent` | `ReactElement` | `null` | No | Elemento prompt di installazione PWA, renderizzato solo quando `ConfigContext.pwa.customPrompt` è truthy |

## Utilizzo

`DefaultLayout` viene consumato automaticamente da `PackageRoutes`:

```jsx
<PackageRoutes
  headerComponent={<AppHeader />}
  showHeaderOnLogin={false}
  headerExcludedRoutes={['/settings/:id', '/print/*']}
  footerComponent={<AppFooter />}
  footerExcludedRoutes={['/settings/:id']}
  promptComponent={<PwaInstallBanner />}
/>
```

Per costruire uno shell di layout personalizzato, usalo come override `globalLayout`:

```jsx
const MyLayout = (
  <DefaultLayout
    isMain={false}
    headerComponent={<AdminHeader />}
    showHeaderOnLogin={false}
    footerComponent={<AdminFooter />}
  />
);

<PackageRoutes globalLayout={MyLayout} />
```

## Usare le proprie rotte

`DefaultLayout` è l'unico componente che disegna gli alert, l'overlay di caricamento, la modal e i toast di Sileo. Un'app host che dichiara le proprie rotte invece di montare `PackageRoutes` non ottiene nulla di tutto questo: `activeAlert` aggiorna comunque lo stato dell'alert, ma non appare nulla a schermo, compresi gli alert che thecore-auth mostra da solo (401, sessione scaduta, errori axios).

**Consigliato:** usa `DefaultLayout` come layout route. Renderizza la rotta corrispondente tramite `<Outlet />`:

```jsx
import { Routes, Route, DefaultLayout } from 'thecore-auth';

<Routes>
  <Route element={<DefaultLayout headerComponent={<MyHeader />} />}>
    <Route path="/" element={<MyLogin />} />
    <Route path="/packages" element={<Packages />} />
  </Route>
</Routes>
```

Deve trovarsi dentro il router e dentro `ConfigProvider`, `LoadingProvider`, `AlertProvider` e `ModalProvider`.

**Alternativa:** monta tu stesso i singoli pezzi, una sola volta, vicino alla root del tuo layout:

```jsx
import { useAlert, useLoading, Alert, Loading } from 'thecore-auth';

function AppShell({ children }) {
  const { showAlert } = useAlert();
  const { isLoading } = useLoading();
  return (
    <>
      {isLoading && <Loading />}
      {showAlert && <Alert />}
      {children}
    </>
  );
}
```

Solo `Alert` e `Loading` sono esportati. La modal aperta con `useModal()` e i toast di Sileo che sostituiscono l'alert su mobile e tablet (`sileoToastEnabled: true`) sono disegnati solo da `DefaultLayout`: se ti servono, usa la configurazione consigliata.

## Note

- L'esclusione delle rotte usa `matchPath` di React Router — pattern come `'/report/:id'` e `'/admin/*'` sono entrambi validi.
- Quando `isMain` è `false`, l'outlet viene renderizzato come frammento semplice (senza wrapper `<main>` e senza comportamento hidden-during-loading). Usalo per dashboard che gestiscono il proprio stato di caricamento.
- Il componente `Alert` viene renderizzato una sola volta, fuori da `<main>`: ogni `activeAlert` mostra un solo alert, che resta visibile anche quando il caricamento nasconde `<main>`.
- La posizione dei toast di Sileo è `"bottom-right"` di default se `sileoToastConfig.position` non è impostato nella config.
- La libreria dei toast viene caricata on demand, in un chunk dedicato. `DefaultLayout` avvia il caricamento all'avvio quando `sileoToastEnabled` è `true`; altrimenti lo carica il primo toast sollevato tramite `useToast`. Il viewport dei toast viene montato una volta caricata la libreria, con la stessa posizione e le stesse opzioni di `sileoToastConfig`, e un toast sollevato durante il caricamento compare appena è pronto. Le PWA devono mettere in precache il chunk aggiuntivo come ogni altro chunk della build (`vite-plugin-pwa` lo fa di default).
