# 12. Trusted origins

Data: 2026-12-15

## Stato

Accettata. Sostituisce la decisione registrata in `.out-of-scope/token-to-foreign-origins.md` (#268).

## Contesto

L'istanza axios autenticata invia `Authorization: Bearer <token>` con ogni richiesta, anche verso
URL assoluti esterni a `baseUri`, e con `renewTokenFromResponse` adotta un header `Token` da
qualsiasi risposta riuscita. Una host app che la usa verso un URL di terze parti consegna a quel
servizio la credenziale dell'utente e gli permette di sostituire il session token. L'#268 scelse
solo la documentazione, per non rompere le host app che chiamano con la stessa istanza un secondo
backend fidato. Il threat model dell'ADR 0010 chiede l'opzione più sicura che non rompa le host app
a sorpresa.

## Decisione

1. **Trusted origin** (`CONTEXT.md`): l'origin di `baseUri`, più ogni origin elencata nella chiave
   di `config.json` `trustedOrigins`.
2. **Entrambe le direzioni**: la credenziale viene inviata solo a una trusted origin, e un session
   token rinnovato viene accettato solo da una trusted origin. Una richiesta verso qualsiasi altra
   origin parte senza la credenziale.
3. **Opt-in fino alla 1.0.0 tramite presenza della chiave**: quando `trustedOrigins` è presente,
   anche come `[]`, la restrizione si applica; quando è assente, l'istanza si comporta come prima.
4. **Predefinito dalla 1.0.0**: un `trustedOrigins` assente equivale a `[]`, quindi è fidato solo
   `baseUri`. Una host app che chiama un secondo backend lo elenca.

## Opzioni considerate

- **Solo documentazione** (#268): scartata; la credenziale trapela la prima volta che una host app
  sbaglia.
- **Un interruttore separato `restrictTokenOrigins`**: scartata; diventerebbe inutile alla 1.0.0 e
  richiederebbe una propria deprecazione.
- **Restrizione attiva di default prima della 1.0.0**: scartata; rompe senza una major le host app
  che chiamano un secondo backend (ADR 0009).

## Conseguenze

- Dalla 1.0.0 la credenziale non può raggiungere per errore, tramite l'istanza, un'origin di terze
  parti.
- Una host app con un secondo backend fidato aggiunge una riga alla propria config, prima o alla
  1.0.0.
- `.out-of-scope/token-to-foreign-origins.md` viene rimosso quando questa modifica viene rilasciata.
