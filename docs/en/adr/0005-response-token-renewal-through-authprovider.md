# 5. Response token renewal through AuthProvider

Date: 2026-12-09

## Status

Accepted

## Context

The MyDeli backend returns a renewed session token in the `Token` header of every response, so a
session should last as long as the user keeps working (Odoo #6688, asked by MyReservation, which
runs with `infiniteSession: false` and therefore without a heartbeat).

The package stored a new token only in `login()` and `fetchHeartbeat()`. `AuthProvider` keeps the
token in its own state and arms the expiring-session logout timer from it. An interceptor added
by the host app could only write `localStorage.accessToken`: the provider's state and timer would
stay on the old token, and the user would be logged out at the first token's expiry.

## Decision

1. **Opt-in.** A config key `renewTokenFromResponse`, `false` by default: existing host apps
   behave exactly as before.
2. **Through AuthProvider's setter.** `fetchAxiosConfig` takes an optional fifth argument, an
   options object; its `onTokenRenewed(token)` is called by the response interceptor.
   `createAxiosInstances` passes the same setter `login()` uses, so state, `localStorage` and the
   expiry timer move together. Callers of `fetchAxiosConfig` without the fifth argument see no
   change.
3. **Narrow scope.** Only 2xx responses renew. Nothing happens when no session token is stored yet
   (this covers the `login()` response and responses that arrive after a logout), when the token is
   the current one, or when it is not a decodable JWT with `exp` (ignored, no logout).
4. **Never with autologin.** The backend token is the installation's fixed credential; replacing
   it with an expiring JWT would turn an autologin installation into an expiring session.

## Considered options

- **Interceptor writes `localStorage` and fires a `window` event that AuthProvider listens to**:
  rejected; it also reaches instances created directly with `fetchAxiosConfig`, but it couples the
  two through an implicit channel and makes the interceptor read the config flag itself.
- **A new session type ("sliding session") next to expiring and infinite**: rejected; renewal is
  orthogonal to the session type and a new mode would rework existing config keys.
- **Renew on error responses too** (e.g. a 422 carrying a token): deferred; the requester's
  acceptance criteria cover successful responses only.

## Consequences

- The fifth argument of `fetchAxiosConfig` is public API; later options join the same object.
- The backend must expose the header through CORS (`Access-Control-Expose-Headers: Token`),
  otherwise the browser hides it and nothing renews.
- With an infinite session every renewal re-arms the heartbeat interval, so frequent responses
  postpone the heartbeat.

## Update — 2026-12-21

Point 4 protects the backend token, not every session of an installation with autologin (#438).
A session opened through the credential login fallback holds a session token and behaves as on an
installation without autologin, so response token renewal applies to it. The backend token is
recognised by one rule shared by every session token check: `autoLogin` on, `backendToken` set,
and the stored credential equal to it.
