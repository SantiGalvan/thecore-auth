# 12. Trusted origins

Date: 2026-12-15

## Status

Accepted. Supersedes the decision recorded in `.out-of-scope/token-to-foreign-origins.md` (#268).

## Context

The authenticated axios instance sends `Authorization: Bearer <token>` with every request, also to
absolute URLs outside `baseUri`, and with `renewTokenFromResponse` it adopts a `Token` header from
any successful response. A host app that uses it toward a third-party URL hands that service the
user's credential, and lets it replace the session token. #268 chose documentation only, to keep
working the host apps that call a second trusted backend with the same instance. The threat model
of ADR 0010 asks for the most secure option that does not break host apps by surprise.

## Decision

1. **Trusted origin** (`CONTEXT.md`): the origin of `baseUri`, plus every origin listed in the
   `config.json` key `trustedOrigins`.
2. **Both directions**: the credential is sent only to a trusted origin, and a renewed session
   token is accepted only from a trusted origin. A request to any other origin goes out without
   the credential.
3. **Opt-in until 1.0.0 by presence of the key**: when `trustedOrigins` is present, even as `[]`,
   the restriction applies; when it is absent, the instance behaves as before.
4. **Default from 1.0.0**: an absent `trustedOrigins` means `[]`, so only `baseUri` is trusted. A
   host app that calls a second backend lists it.

## Considered options

- **Documentation only** (#268): rejected; the credential leaks the first time a host app gets it
  wrong.
- **A separate switch `restrictTokenOrigins`**: rejected; it would become useless at 1.0.0 and need
  its own deprecation.
- **Restriction on by default before 1.0.0**: rejected; it breaks host apps that call a second
  backend without a major (ADR 0009).

## Consequences

- From 1.0.0 the credential cannot reach a third-party origin through the instance by mistake.
- A host app with a second trusted backend adds one line to its config, before or at 1.0.0.
- `.out-of-scope/token-to-foreign-origins.md` is removed when this change ships.
