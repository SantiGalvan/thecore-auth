# Restricting the session token to the `baseURL` origin

The authenticated axios instance (`createAxiosInstances`, `fetchAxiosConfig`) does not check where a
request goes. It sends `Authorization: Bearer <token>` with every request, also to absolute or
protocol-relative URLs outside `baseURL`, and with `renewTokenFromResponse: true` it adopts a new
token from the `Token` header of any 2xx response, whatever its origin.

The library will not restrict either behavior to the `baseURL` origin. The rule is documented
instead: use the authenticated instance only toward backends you trust, and a plain axios instance
for third-party URLs.

## Why this is out of scope

Host apps already rely on the current behavior. Some call more than one backend they trust with
the same instance, passing absolute URLs:

```js
const api = await createAxiosInstances();

await api.get('/orders');                                  // baseURL backend
await api.get('https://reports.example.com/api/summary');  // second trusted backend, same token
```

Dropping the header (or ignoring the `Token` header) for every origin other than `baseURL` would
silently break those calls with a `401` after an update, and this package does not change public
behavior that way: a fix keeps what host apps already do working. An allow-list option would keep
them working, but every app that uses a second backend would have to configure it just to keep what
it has today.

Neither behavior is exploitable on its own: the token only leaves a trusted backend when the host
app itself points the authenticated instance at an untrusted URL. That is a usage error the
documentation can prevent at no cost to existing apps, so the rule is documented in `README.md`,
`DOCUMENTATION_IT.md`, `DOCUMENTATION_ES.md` and the `fetchAxiosConfig` / `AuthProvider` reference
docs.

```js
import { axios } from 'thecore-auth';

const thirdParty = axios.create();            // no session token, no token renewal
await thirdParty.get('https://api.thirdparty.example/rates');
```

## Prior requests

- #268: restrict the session token and the response token renewal to the `baseURL` origin (found by
  the security audit of commit 3f01c00; rejected at triage, the rule is documented instead)
