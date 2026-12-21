import { describe, it, expect } from "vitest";
import { classifySessionToken, toRenewalDelay } from "./sessionToken.js";

// Classificazione pura del session token: nessun render, nessun fake timer, il clock entra come `now`.

const base64Url = (value) =>
    btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

const makeJwt = (payload) => `${base64Url({ alg: "HS256", typ: "JWT" })}.${base64Url(payload)}.signature`;

// 2026-12-21 10:00:00.400 UTC: un istante a metà secondo, così si vede l'arrotondamento al secondo.
const NOW = Date.UTC(2026, 11, 21, 10, 0, 0, 400);
const NOW_SECONDS = Date.UTC(2026, 11, 21, 10, 0, 0) / 1000;

const BACKEND_TOKEN = "backend-token"; // secret-check: allow (token di test finto)
const autologinConfig = { autoLogin: true, backendToken: BACKEND_TOKEN };
const noAutologinConfig = { autoLogin: false, backendToken: BACKEND_TOKEN };

describe("classifySessionToken", () => {
    it.each([
        ["undefined", undefined],
        ["null", null],
        ["an empty string", ""],
    ])("finds no token when the credential is %s", (_, credential) => {
        expect(classifySessionToken(credential, { ...autologinConfig, now: NOW })).toEqual({ state: "none" });
    });

    it("recognises the backend token of an autologin installation", () => {
        expect(classifySessionToken(BACKEND_TOKEN, { ...autologinConfig, now: NOW })).toEqual({ state: "backend" });
    });

    it("treats the backend token as an invalid session token when autologin is off", () => {
        expect(classifySessionToken(BACKEND_TOKEN, { ...noAutologinConfig, now: NOW }).state).toBe("invalid");
    });

    it("never treats a credential as the backend token when no backend token is configured", () => {
        expect(classifySessionToken("", { autoLogin: true, backendToken: "", now: NOW })).toEqual({ state: "none" });
        expect(classifySessionToken("anything", { autoLogin: true, backendToken: undefined, now: NOW }).state).toBe("invalid");
    });

    it("gives a valid session token its remaining lifetime, counted from the current second", () => {
        const token = makeJwt({ sub: "42", exp: NOW_SECONDS + 90 });

        expect(classifySessionToken(token, { ...autologinConfig, now: NOW })).toEqual({ state: "valid", remainingLifetime: 90_000 });
    });

    it.each([
        ["expires this second", 0],
        ["expired a minute ago", -60],
    ])("finds a session token expired when it %s", (_, offset) => {
        const token = makeJwt({ sub: "42", exp: NOW_SECONDS + offset });

        expect(classifySessionToken(token, { ...noAutologinConfig, now: NOW })).toEqual({ state: "expired" });
    });

    it("finds a session token without exp invalid, with no decoding error", () => {
        const token = makeJwt({ sub: "42" });

        expect(classifySessionToken(token, { ...noAutologinConfig, now: NOW })).toEqual({ state: "invalid" });
    });

    it("finds an unreadable token invalid and hands back the decoding error", () => {
        const result = classifySessionToken("not-a-jwt", { ...noAutologinConfig, now: NOW }); // secret-check: allow (token di test finto)

        expect(result.state).toBe("invalid");
        expect(result.error).toBeInstanceOf(Error);
    });
});

describe("toRenewalDelay", () => {
    it("takes the renewal lead time off the remaining lifetime", () => {
        expect(toRenewalDelay(90_000, 30_000)).toBe(60_000);
    });

    it("has no delay when there is no remaining lifetime", () => {
        expect(toRenewalDelay(undefined, 30_000)).toBeUndefined();
    });
});
