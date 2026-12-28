# LoginFormProvider / useLoginForm

> 🇬🇧 [English](../../contexts/LoginFormProvider.md) | 🇪🇸 [Español](../../es/contexts/LoginFormProvider.md)

## Panoramica

`LoginFormProvider` gestisce lo stato del form di login: valori dei campi, label, placeholder, testo del pulsante e classi di stile della card/logo. Avvolge la funzione `login` di `AuthProvider` e svuota il form in base all'esito del login: la password dopo un login riuscito, entrambi i campi dopo uno fallito quando il flag `clearLoginFormOnError` della config è attivo. Deve essere annidato dentro `AuthProvider` e `ConfigProvider`.

---

## Setup

Inserire `LoginFormProvider` all'interno di `AuthProvider` e `ConfigProvider`.

```jsx
import {
  ConfigProvider,
  AlertProvider,
  LoadingProvider,
  AuthProvider,
  LoginFormProvider,
} from 'thecore-auth';

function App() {
  return (
    <ConfigProvider>
      <AlertProvider>
        <LoadingProvider>
          <AuthProvider>
            <LoginFormProvider>
              {/* componenti della pagina di login */}
            </LoginFormProvider>
          </AuthProvider>
        </LoadingProvider>
      </AlertProvider>
    </ConfigProvider>
  );
}
```

### Props del provider

Ogni prop è facoltativa e imposta solo il **valore iniziale** del corrispondente stato di `useLoginForm`. Una
prop modificata dopo il mount non viene applicata: per cambiare un valore in seguito usa i setter di `useLoginForm`.

```jsx
<LoginFormProvider title="Accedi" label="Username" type="text" buttonText="Entra">
  {/* pagina di login */}
</LoginFormProvider>
```

| Prop | Tipo | Default | Descrizione |
|---|---|---|---|
| `title` | `string` | `'Accedi'` | Titolo della card del form |
| `label` | `string` | `'Email'` | Label del campo identificatore |
| `type` | `string` | `'email'` | Tipo di input del campo identificatore |
| `placeholder` | `string` | `'example@example.it'` | Placeholder del campo identificatore |
| `buttonText` | `string` | `'Accedi'` | Testo del pulsante di invio |
| `styleCardForm` | `string` | — | Classi aggiunte alla card del form |
| `styleContainerLogo` | `string` | — | Classi aggiunte al contenitore del logo |
| `styleLogo` | `string` | — | Classi aggiunte al logo |
| `overrideStyle` | `object` | `{}` | Stringhe di classi per slot che sostituiscono quelle predefinite |
| `customVersion` | `string` | `null` | Versione mostrata al posto di quella dell'app |

Il logo non è una prop del provider: passalo alla pagina con la sua prop `Logo` (`Login`, `SmartLogin`).

---

## API dell'hook

```js
const loginForm = useLoginForm();
```

| Valore | Tipo | Descrizione |
|---|---|---|
| `title` | `string` | Titolo della card (default: `'Accedi'`) |
| `setTitle` | `(value: string) => void` | Sovrascrive il titolo della card |
| `label` | `string` | Label dell'input (default: `'Email'`) |
| `setLabel` | `(value: string) => void` | Sovrascrive la label dell'input |
| `type` | `string` | Tipo dell'input (default: `'email'`) |
| `setType` | `(value: string) => void` | Sovrascrive il tipo di input (es. `'text'` per un campo username) |
| `placeholder` | `string` | Placeholder dell'input (default: `'example@example.it'`) |
| `setPlaceholder` | `(value: string) => void` | Sovrascrive il placeholder |
| `buttonText` | `string` | Label del pulsante di invio (default: `'Accedi'`) |
| `setButtonText` | `(value: string) => void` | Sovrascrive la label del pulsante |
| `formData` | `{ email: string, password: string }` | Valori controllati del form |
| `setFormData` | `(data: object) => void` | Sostituisce l'intero oggetto formData |
| `changeData` | `(key: string, value: string) => void` | Aggiorna un singolo campo in `formData` |
| `handleLogin` | `(e: FormEvent) => Promise<boolean>` | Chiama `login(e, formData)` e, al termine, svuota il form in base al suo esito. Si risolve con quell'esito: `true` quando l'utente ha effettuato l'accesso |
| `LogoImg` | `any` | Solo valore memorizzato (default: `undefined`). Né `Login` né `SmartLogin` lo renderizzano: passa il logo con la prop `Logo` della pagina |
| `setLogoImg` | `(value: any) => void` | Imposta `LogoImg` |
| `styleCardForm` | `string \| undefined` | Classi aggiunte alla card del form |
| `setStyleCardForm` | `(classes: string) => void` | Imposta le classi della card del form |
| `styleContainerLogo` | `string \| undefined` | Classi aggiunte al contenitore del logo |
| `setStyleContainerLogo` | `(classes: string) => void` | Imposta le classi del contenitore del logo |
| `styleLogo` | `string \| undefined` | Classi aggiunte al logo |
| `setStyleLogo` | `(classes: string) => void` | Imposta le classi del logo |
| `overrideStyle` | `object` | Stringhe di classi per slot che sostituiscono le classi predefinite (default: `{}`); chiavi degli slot nei documenti di `Login`, `SmartLogin` e `LoginForm` |
| `setOverrideStyle` | `(style: object) => void` | Imposta gli override delle classi per slot |
| `customVersion` | `string \| null` | Stringa di versione personalizzata visualizzata nella card (default: `null`, mostra la versione del pacchetto) |
| `setCustomVersion` | `(version: string \| null) => void` | Sovrascrive la stringa di versione visualizzata |

---

## Utilizzo

```jsx
import { useLoginForm } from 'thecore-auth';
import { useEffect } from 'react';

function CustomLoginPage() {
  const {
    setTitle,
    setLabel,
    setPlaceholder,
    setButtonText,
    handleLogin,
    formData,
    changeData,
  } = useLoginForm();

  useEffect(() => {
    // Personalizza l'aspetto del form di login al mount
    setTitle('Bentornato');
    setLabel('Username');
    setPlaceholder('tuo.username');
    setButtonText('Accedi');
  }, []);

  return (
    <form onSubmit={handleLogin}>
      <label>{/* label renderizzata da LoginForm */}</label>
      <input
        value={formData.email}
        onChange={e => changeData('email', e.target.value)}
      />
      <input
        type="password"
        value={formData.password}
        onChange={e => changeData('password', e.target.value)}
      />
      <button type="submit">Accedi</button>
    </form>
  );
}
```

---

## Note

- `formData` usa la chiave `email` per il campo identificatore anche quando `type` è impostato a `'text'` — il nome della chiave non cambia.
- `handleLogin` attende `login` e svuota il form solo quando il suo esito è noto: mentre il login è in corso i campi mantengono ciò che l'utente ha digitato. Un login riuscito svuota sempre la password e mantiene l'email, qualunque cosa dica `clearLoginFormOnError`, così nessuna password resta nel form (il provider di solito avvolge l'intera app e sopravvive alla pagina di login). Un login fallito svuota entrambi i campi quando `clearLoginFormOnError` è `true`, altrimenti li mantiene. `Login` e `SmartLogin` inviano entrambi tramite `handleLogin`.
- `LoginForm` (il componente UI) legge da questo contesto automaticamente — montarlo dentro `LoginFormProvider` è sufficiente per cablarlo senza props aggiuntive.
- `Login` e `SmartLogin` non avvolgono `LoginFormProvider`: montali al suo interno, altrimenti `useLoginForm` lancia `Non puoi modificare La login`.
