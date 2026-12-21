# 5. Rinnovo del token dalla risposta tramite AuthProvider

Data: 2026-12-09

## Stato

Accettata

## Contesto

Il backend MyDeli restituisce un session token rinnovato nell'header `Token` di ogni risposta, quindi
una sessione dovrebbe durare finché l'utente continua a lavorare (Odoo #6688, richiesto da
MyReservation, che gira con `infiniteSession: false` e quindi senza heartbeat).

Il package salvava un nuovo token solo in `login()` e `fetchHeartbeat()`. `AuthProvider` mantiene il
token nel proprio stato e arma da esso il timer di logout della sessione a scadenza. Un interceptor
aggiunto dall'app host poteva solo scrivere `localStorage.accessToken`: lo stato e il timer del
provider sarebbero rimasti sul vecchio token, e l'utente sarebbe stato disconnesso alla scadenza del
primo token.

## Decisione

1. **Opt-in.** Una chiave di config `renewTokenFromResponse`, `false` per default: le app host
   esistenti si comportano esattamente come prima.
2. **Tramite il setter di AuthProvider.** `fetchAxiosConfig` accetta un quinto argomento opzionale,
   un oggetto di opzioni; il suo `onTokenRenewed(token)` viene chiamato dall'interceptor di risposta.
   `createAxiosInstances` passa lo stesso setter usato da `login()`, così stato, `localStorage` e
   timer di scadenza si muovono insieme. I chiamanti di `fetchAxiosConfig` senza il quinto argomento
   non vedono alcun cambiamento.
3. **Ambito ristretto.** Rinnovano solo le risposte 2xx. Non succede nulla quando non è ancora
   salvato alcun session token (copre la risposta di `login()` e le risposte che arrivano dopo un
   logout), quando il token è quello corrente, o quando non è un JWT decodificabile con `exp`
   (ignorato, nessun logout).
4. **Mai con l'autologin.** Il backend token è la credenziale fissa dell'installazione; sostituirlo
   con un JWT a scadenza trasformerebbe un'installazione in autologin in una sessione a scadenza.

## Opzioni considerate

- **L'interceptor scrive `localStorage` e lancia un evento `window` che AuthProvider ascolta**:
  scartata; raggiunge anche le istanze create direttamente con `fetchAxiosConfig`, ma accoppia i due
  tramite un canale implicito e costringe l'interceptor a leggere da solo il flag di config.
- **Un nuovo tipo di sessione ("sliding session") accanto a quella a scadenza e a quella infinita**:
  scartata; il rinnovo è ortogonale al tipo di sessione e una nuova modalità costringerebbe a
  rielaborare le chiavi di config esistenti.
- **Rinnovare anche sulle risposte di errore** (ad es. un 422 che porta un token): rimandata; i
  criteri di accettazione del richiedente coprono solo le risposte riuscite.

## Conseguenze

- Il quinto argomento di `fetchAxiosConfig` è API pubblica; le opzioni future si aggiungeranno allo
  stesso oggetto.
- Il backend deve esporre l'header tramite CORS (`Access-Control-Expose-Headers: Token`), altrimenti
  il browser lo nasconde e nulla viene rinnovato.
- Con una sessione infinita ogni rinnovo riarma l'intervallo dell'heartbeat, quindi risposte frequenti
  posticipano l'heartbeat.

## Aggiornamento — 2026-12-21

Il punto 4 protegge il backend token, non ogni sessione di un'installazione con autologin (#438).
Una sessione aperta tramite il credential login fallback ha un session token e si comporta come su
un'installazione senza autologin, quindi il rinnovo dalla response si applica anche a lei. Il backend
token si riconosce con un'unica regola condivisa da tutti i controlli del session token: `autoLogin`
attivo, `backendToken` impostato e la credenziale salvata uguale a esso.
