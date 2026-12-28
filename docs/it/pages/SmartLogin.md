# SmartLogin

> [English](../../en/pages/SmartLogin.md) | [Español](../../es/pages/SmartLogin.md)

> **Deprecato.** `SmartLogin` viene rimosso nella 1.0.0 ([ADR 0018](../adr/0018-accessible-login-is-opt-in.md), punto 7). Usa [`Login`](Login.md), che ha le stesse opzioni grafiche. Al primo render di ogni caricamento di pagina scrive un `console.warn` che nomina `Login` e la 1.0.0.

## Panoramica

`SmartLogin` renderizza `Login` e traduce le proprie props in quelle di `Login`. Tutto il resto, compresi l'autologin e i suoi fallback, è descritto in [Login](Login.md).

## Import

```js
import { SmartLogin } from 'thecore-auth';
```

## Props

| Nome | Tipo | Default | Su `Login` |
|------|------|---------|------------|
| `Logo` | `React.ComponentType` | `undefined` | `Logo` |
| `backgroundSrc` | `string` | la variabile CSS `--bg-image` | `backgroundSrc` |
| `overlayOpacity` | `number` | `0.5` | `backgroundOpacity` |
| `overlayColor` | `string` | `'#f1f1f1'` | `backgroundColor` |
| `cardVariant` | `'solid' \| 'glass' \| 'minimal'` | `'solid'` | `cardVariant`; `'minimal'` ha l'aspetto di `'solid'` |
| `cardPosition` | `'center' \| 'left' \| 'right'` | `'center'` | `cardPosition` |
| `logoPosition` | `'left' \| 'top'` | `'left'` | `logoPosition` |
| `animateEntrance` | `boolean` | `true` | `animateEntrance`, lì disattivato di default |
| `showPasswordToggle` | `boolean` | `true` | Nessun equivalente. `false`, o un qualsiasi valore falsy, rimuove il controllo per mostrare la password, qualunque cosa dica `passwordReveal`; negli altri casi decidono [`accessibleLogin` e `passwordReveal`](Login.md#login-accessibile) |

`SmartLogin` disegna sempre la linea tra logo e form: su `Login` è `showDivider`, disattivata di default. Non ha la prop `AutoLoginFallback`: per sostituire il fallback di autologin predefinito, usa `Login`.

## Passare a Login

Sulle rotte predefinite, rimuovi la tua rotta di login e passa le opzioni a `PackageRoutes`:

```jsx
// Before
<SmartLogin Logo={Logo} backgroundSrc="/images/office.jpg" overlayOpacity={0.6} cardVariant="glass" />

// After
<PackageRoutes
  logoImg={Logo}
  loginProps={{
    backgroundSrc: '/images/office.jpg',
    backgroundOpacity: 0.6,
    cardVariant: 'glass',
    showDivider: true,
    animateEntrance: true,
  }}
/>
```

In un albero di routing personalizzato, renderizza `Login` con le stesse props. Se usavi `showPasswordToggle={false}`, lascia `passwordReveal` fuori da `config.json`, oppure impostala a `"never"`: per default non c'è il controllo per mostrare la password.

## Cosa è cambiato nella 0.0.243

Fino alla 0.0.242 `SmartLogin` era una pagina a sé. Ora si comporta come `Login`:

- Esegue l'autologin e mostra il suo fallback, oppure il form con il fallback con login da credenziali.
- Il controllo per mostrare la password esiste solo con `accessibleLogin` attivo e `passwordReveal` impostata a `"timed"` o `"toggle"`.
- Ogni chiave di `overrideStyle` sostituisce le classi predefinite del proprio slot, e vale anche `container`.
- `cardVariant="minimal"` ha l'aspetto di `"solid"`.
- Il browser blocca un invio con campi vuoti o non validi.
- Il pulsante di invio non mostra lo spinner: il loader copre già il form.
- L'id della pagina è `login-page`, e gli id dei campi sono `user-email` e `password`: aggiorna le regole CSS e i test che usano quelli vecchi, o le classi `lp-*`.
- Su uno schermo verticale largo almeno 640px (un tablet) il logo sta di fianco al form: la vecchia pagina lo metteva sempre sopra. Passa `logoPosition="top"` per tenerlo lì. Sotto i 640px è sempre sopra, anche in orizzontale.
- Con il logo sopra il form, il logo non è più sbiadito, non ha una linea sotto e può essere più grande: fino a `--login-logo-max-width` e al 20% dell'altezza sugli schermi larghi, invece di 160×90px.
- Senza `Logo`, la sua metà della card resta vuota, invece di lasciare il form al centro.
- Durante un login i campi non sono più disabilitati: il loader li copre, e un secondo invio viene ignorato.
- La pagina non aggiunge più `role` e `aria-label` alla pagina, al form, alla versione e al logo: se ti serve, dai un nome al logo nel tuo componente.
