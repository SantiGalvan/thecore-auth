# useAuthStorage

> [English](../../../docs/en/hooks/useAuthStorage.md) | [Versión española](../../es/hooks/useAuthStorage.md)

## Panoramica

`useAuthStorage` gestisce i due valori di autenticazione memorizzati in `localStorage` — il token di accesso e l'oggetto utente — attraverso un'interfaccia unificata. È costruito sopra [`useStorage`](./useStorage.md) ed è usato internamente da `AuthProvider`.

## Importazione

```js
import { useAuthStorage } from 'thecore-auth';
```

## Parametri

Questo hook non accetta parametri.

## Valore restituito

| Chiave | Tipo | Descrizione |
|--------|------|-------------|
| `token` | `string | null` | Token JWT di accesso letto dalla chiave `localStorage` `"accessToken"`. |
| `user` | `object | null` | Oggetto utente letto dalla chiave `localStorage` `"user"`. |
| `setToken` | `(value) => void` | Persiste un nuovo token di accesso nello stato e in `localStorage`. |
| `setUser` | `(value) => void` | Persiste un nuovo oggetto utente nello stato e in `localStorage`. |
| `storageLogout` | `() => void` | Rimuove sia `"accessToken"` che `"user"` da `localStorage` e reimposta lo stato a `null`. |

## Utilizzo

```jsx
import { useAuthStorage } from 'thecore-auth';

function SessionPanel() {
  const { token, user, setToken, setUser, storageLogout } = useAuthStorage();

  const handleLogin = (authResponse) => {
    setToken(authResponse.accessToken);
    setUser(authResponse.user);
  };

  const handleLogout = () => {
    storageLogout(); // clears both token and user from localStorage
  };

  if (!token) {
    return <button onClick={() => handleLogin({ accessToken: 'abc', user: { name: 'Alice' } })}>Accedi</button>;
  }

  return (
    <div>
      <p>Connesso come {user?.name}</p>
      <button onClick={handleLogout}>Disconnetti</button>
    </div>
  );
}
```

## Note

- `token` e `user` vengono letti da `localStorage`, quindi la sessione sopravvive ai refresh di pagina. Una chiave mancante viene letta come `null` e la lettura non scrive mai in `localStorage`.
- Ogni chiamata condivide la stessa sessione salvata: quando `AuthProvider` esegue il login, rinnova il token di sessione (heartbeat o rinnovo dal token della risposta), esegue il logout, o una richiesta autenticata riceve un 401, ogni componente montato che usa `useAuthStorage` si ri-renderizza con i nuovi valori. Un valore impostato da un componente è visto da tutti gli altri.
- Un valore salvato che non è JSON valido viene letto come `null` (nessuna sessione), con un solo `console.error` che non include il valore. Se `localStorage` rifiuta una scrittura (quota superata, storage bloccato), il nuovo valore viene tenuto in memoria per ogni chiamante finché una scrittura successiva non riesce.
- `storageLogout` rimuove solo le chiavi `"accessToken"` e `"user"`; **non** chiama `localStorage.clear()`, quindi le chiavi non correlate vengono preservate.
- Solo le modifiche fatte tramite `useAuthStorage` o da `AuthProvider` raggiungono i componenti montati. Un valore scritto direttamente in `localStorage` (o tramite `useStorage` con la stessa chiave) viene letto al render successivo ma non ne provoca uno.
- Anche le modifiche fatte in un'altra tab dello stesso browser (login, rinnovo, logout, un 401) raggiungono ogni componente montato: l'hook ascolta l'evento `storage` del browser per le chiavi `"accessToken"` e `"user"`. Come `AuthProvider` reagisce a queste modifiche è descritto in [AuthProvider](../contexts/AuthProvider.md).
- `setToken` e `setUser` accettano un valore o una funzione updater (`previous => next`), come il setter di `useState`.
- `setToken`, `setUser` e `storageLogout` mantengono la stessa identità tra un render e l'altro, come il setter di `useState`, quindi possono essere elencati tra le dipendenze di effect o `useCallback` senza farli rieseguire.
- Preferire il consumo dello stato di autenticazione tramite `useAuth` (l'hook `AuthContext`) piuttosto che chiamare direttamente `useAuthStorage` — `AuthProvider` gestisce già questi valori per te.
