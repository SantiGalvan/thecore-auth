# Login

> [English](../../pages/Login.md) | [Español](../../es/pages/Login.md)

## Panoramica

`Login` è la pagina di login standard. Renderizza un layout a card con il logo su un lato e `LoginForm` sull'altro. Gestisce automaticamente quattro scenari:

1. **Già autenticato** — se token valido e ID utente sono presenti nello storage, l'utente viene navigato immediatamente a `firstPrivatePath + user.id`.
2. **Auto-login attivo, in attesa** — mostra uno spinner `Loading` a schermo intero mentre il flusso di auto-login è in esecuzione.
3. **Auto-login fallito** — renderizza `AutoLoginFallback` (o il `DefaultAutoLoginFallback` integrato) con l'errore e la funzione per ritentare l'auto-login.
4. **Fallback con login da credenziali** — con `autoLoginCredentialFallback: true` in `config.json`, un auto-login fallito (o un login da credenziali terminato) renderizza la normale pagina di login più un pulsante **Riprova accesso automatico** al posto del fallback; vedi [Fallback con login da credenziali](#fallback-con-login-da-credenziali).

Il form è gestito da `LoginFormContext`. Gli override di stile vengono anch'essi letti da `LoginFormContext`.

## Import

```js
import { Login } from 'thecore-auth';
```

`Login` viene renderizzato automaticamente sulla rotta `"/"` da `PackageRoutes`. L'import diretto è necessario solo per alberi di routing personalizzati.

## Props

| Nome | Tipo | Default | Richiesto | Descrizione |
|------|------|---------|-----------|-------------|
| `Logo` | `React.ComponentType` | `undefined` | No | Componente SVG/immagine renderizzato nell'area logo della card |
| `AutoLoginFallback` | `React.ComponentType<{ error: unknown, retry: () => void }>` | `DefaultAutoLoginFallback` | No | Componente mostrato quando l'auto-login fallisce; riceve l'errore come prop `error` e la funzione per ritentare l'auto-login (`retryAutoLogin` di `useAuth()`) come prop `retry` |

## Fallback auto-login predefinito

Quando l'auto-login fallisce e non viene passato alcun `AutoLoginFallback`, `Login` mostra `DefaultAutoLoginFallback`: un messaggio centrato, una riga di dettaglio e un pulsante **Riprova**. Il messaggio e il dettaglio dipendono dalla causa dell'errore:

| Causa | Messaggio | Dettaglio |
|-------|-----------|-----------|
| La richiesta non ha ricevuto risposta (rete non raggiungibile) | `Impossibile raggiungere il server.` | `Controlla la connessione di rete e riprova.` |
| Status della risposta `401` o `403` (token del backend non valido o scaduto) | `Token non valido o scaduto.` | `Le credenziali di accesso automatico non sono più valide.` |
| Status della risposta `500` o superiore | `Errore del server.` | `Il servizio non è al momento disponibile. Riprova più tardi.` |
| Qualsiasi altro status della risposta | `Errore <status>.` (es. `Errore 404.`) | `Si è verificato un errore imprevisto.` |
| Qualsiasi altro caso, inclusa una risposta riuscita senza utente | `Accesso automatico non riuscito.` | `Si è verificato un errore imprevisto.` |

**Riprova** esegue di nuovo l'auto-login senza ricaricare la pagina: `Login` mostra il loader mentre è in esecuzione, poi porta l'utente alla pagina di destinazione in caso di successo, oppure mostra di nuovo il fallback con il nuovo errore in caso di fallimento.

Il fallback non offre alcun modo di raggiungere il form delle credenziali, per scelta di design: un'installazione con auto-login accede con il token del backend condiviso dall'intera installazione, quindi i suoi utenti non hanno credenziali proprie. Un'installazione i cui utenti hanno anche delle credenziali attiva invece il [fallback con login da credenziali](#fallback-con-login-da-credenziali).

Per un comportamento diverso (altri testi o layout, altre azioni) passa il tuo componente tramite `AutoLoginFallback`; riceve lo stesso `error`, e `retry` per eseguire di nuovo l'auto-login.

## Fallback con login da credenziali

Con `autoLogin: true` e `autoLoginCredentialFallback: true` in `config.json`, un auto-login fallito non renderizza `AutoLoginFallback`: `Login` mostra la normale pagina di login (form, logo, versione, stili) e, in fondo, un pulsante **Riprova accesso automatico**. La pagina non mostra alcun messaggio di errore; l'errore resta nella console e in `autoLoginError`.

- **Riprova accesso automatico** esegue `retryAutoLogin()`: il loader mentre è in esecuzione, poi la landing page in caso di successo, oppure di nuovo la pagina di login con il pulsante in caso di fallimento.
- Un login tramite il form si comporta come in un'installazione senza auto-login. Quando quella sessione termina (logout, scadenza, 401) l'utente torna a questa pagina e l'auto-login non viene eseguito da solo: solo il pulsante lo avvia.

`autoLoginCredentialFallback` viene ignorato quando `autoLogin` è disattivato; assente o `false`, la pagina si comporta come descritto sopra (scenari 2 e 3).

## Login fallito

Un login che fallisce lascia l'utente sul form con un solo alert di tipo danger:

| Causa | Alert |
|-------|-------|
| Nessuna risposta (server irraggiungibile) | `axiosErrors.networkError` da `config.json`; senza la chiave, `Impossibile raggiungere il server. Controlla la connessione di rete e riprova.` |
| Risposta riuscita senza token di sessione | `axiosErrors.defaultMessage` |
| Risposta con uno status di errore | Il testo per quello status (`axiosErrors`, oppure `getAxiosErrorMessage` di `AuthProvider`, che può anche sopprimere l'alert) |

`getAxiosErrorMessage` non viene chiamata nei primi due casi.

Mentre un login è in corso il pulsante di invio è disabilitato e un secondo invio viene ignorato. Dopo un fallimento si può inviare subito un nuovo login, e il focus torna sul campo da correggere; vedi [LoginForm](../components/LoginForm.md#note).

## Login accessibile

Con `accessibleLogin: true` in `config.json`, o nella configurazione del dispositivo di un singolo dispositivo, `Login` è più facile da leggere e da usare. Se la chiave è assente o `false`, la pagina ha l'aspetto di sempre.

- **Contrasto**: bordo e segnaposto degli input più scuri. Il pulsante di invio, la versione e il pulsante **Riprova accesso automatico** mantengono i colori che hanno senza l'opzione.
- **Dimensioni**: campi e pulsante di invio alti 48px, testo dei campi a 16px.
- **Mostra password**: un pulsante **Mostra password** / **Nascondi password** dentro il campo password, a meno che [`passwordReveal`](#visualizzazione-della-password) non lo escluda.

Colori e dimensioni sono nuovi valori predefiniti delle variabili CSS elencate in [Variabili CSS](../css/css-variables.md#login-accessibile), quindi i valori impostati dalla tua app prevalgono comunque:

- Se imposti `--padding-input` o `--padding-primary-button`, i campi o il pulsante mantengono il tuo padding e possono restare sotto i 48px. Rimuovi l'override per ottenere la dimensione maggiore.
- Il testo bianco sul colore primario predefinito ha un contrasto di 3.04:1, sotto i 4.5:1 di WCAG AA. Se la tua installazione lo richiede, imposta `--color-primary` e `--color-primary-hover` su colori più scuri.

`overrideStyle` funziona come senza l'opzione. `SmartLogin` non legge né `accessibleLogin` né `passwordReveal`. Le motivazioni sono nell'[ADR 0018](../adr/0018-accessible-login-is-opt-in.md).

### Visualizzazione della password

`passwordReveal` sceglie come l'utente può mostrare la password digitata. Viene letta solo con `accessibleLogin: true`, e una configurazione del dispositivo può impostarla per un singolo dispositivo.

| Valore | Comportamento |
|--------|---------------|
| `"timed"` (default, chiave assente) | La password torna nascosta 10 secondi dopo la pressione che l'ha mostrata. La durata è fissa, e la digitazione non la fa ripartire |
| `"toggle"` | La password resta visibile finché l'utente non la nasconde |
| `"never"` | Non c'è il pulsante per mostrare la password |
| Qualsiasi altro valore, `""` e `null` inclusi | Come `"never"`, con un warning in console per caricamento di pagina |

Con `"timed"` e `"toggle"` la password all'inizio è nascosta, e torna nascosta anche con una seconda pressione, a ogni invio e quando la pagina va in background (un'altra scheda, un dispositivo in standby).

Sui terminali condivisi e sugli schermi esposti al pubblico imposta `"never"`: vedi [il threat model](../security/threat-model.md#6-password-mostrata-a-schermo).

## Utilizzo

### Via `PackageRoutes` (standard)

```jsx
import { PackageRoutes } from 'thecore-auth';
import Logo from './assets/logo.svg?react';

function App() {
  return (
    <PackageRoutes
      logoImg={Logo}
      pathImg="/assets/logo.svg"
    />
  );
}
```

### Fallback auto-login personalizzato

Per fornire un fallback custom, usa `Login` direttamente in un albero di routing personalizzato:

```jsx
import { Login } from 'thecore-auth';
import Logo from './assets/logo.svg?react';
import MyAutoLoginError from './components/MyAutoLoginError';

<Route index element={<Login Logo={Logo} AutoLoginFallback={MyAutoLoginError} />} />
```

Un fallback personalizzato con un proprio pulsante per ritentare:

```jsx
const MyAutoLoginError = ({ error, retry }) => (
  <section>
    <p>Sign-in failed: {error?.message}</p>
    <button onClick={retry}>Try again</button>
  </section>
);
```

## Note

- Il badge versione (in alto a sinistra) viene mostrato quando `version` o `customVersion` è impostato in `LoginFormContext`.
- Layout e classi di stile possono essere sovrascritti tramite `overrideStyle` di `LoginFormContext` (chiavi: `container`, `cardForm`, `containerLogo`, `logo`).
- `Login` deve essere montato dentro `LoginFormProvider` (non ne avvolge uno da sé); fuori da esso la pagina lancia `Non puoi modificare La login`.
- Il logo proviene solo dalla prop `Logo`: `LogoImg` di `LoginFormContext` non viene renderizzato.
- `Login` chiama `useViewportHeight()` per correggere il problema `100vh` sui browser mobile.
- Sugli schermi piccoli l'altezza della card è un minimo: la card cresce con il suo contenuto, un logo alto si riduce alla sua quota della card e la pagina scorre quando serve.
- Mentre è mostrato il pulsante **Riprova accesso automatico**, il container della pagina mantiene `4rem` di padding sotto il form per ospitarlo, anche quando `overrideStyle.container` sostituisce le classi predefinite.
- `DefaultAutoLoginFallback` è un componente interno e non viene esportato dal pacchetto.
