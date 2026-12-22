import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { fakeAdapter, httpError, respond, stubFetch } from "../test/network.js";

// Seam S1: la vera libreria axios e i suoi veri interceptor girano contro un fakeAdapter.
vi.mock("axios", async (importOriginal) =>
    (await import("../test/network.js")).mockAxiosModule(importOriginal));

const CONFIG = {
    baseUri: "https://backend.test/api/v2/",
    axiosErrors: {
        unauthorized: "Unauthorized message",
        notFound: "Not found message",
        defaultMessage: "Generic error",
    },
};

const stubConfigFetch = (config = CONFIG) => stubFetch({ config });

const failWith = (status, data = {}) =>
    fakeAdapter.mockImplementationOnce(async (config) => { throw httpError(config, status, data); });

// config.json è in cache a livello di modulo: reimporta un modulo nuovo per ogni test.
const loadFetchAxiosConfig = async () => {
    vi.resetModules();
    return (await import("./axiosInstance.js")).fetchAxiosConfig;
};

describe("fetchAxiosConfig", () => {
    beforeEach(() => {
        localStorage.clear();
        fakeAdapter.mockReset();
        fakeAdapter.mockImplementation(async (config) => respond(config));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("sends requests to the baseUri from config.json", async () => {
        stubConfigFetch();
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        const instance = await fetchAxiosConfig();
        await instance.get("users/");

        expect(fetch).toHaveBeenCalledWith("/config.json");
        const sent = fakeAdapter.mock.calls[0][0];
        expect(sent.baseURL).toBe(CONFIG.baseUri);
        expect(sent.url).toBe("users/");
    });

    it("attaches the stored session token as a Bearer Authorization header", async () => {
        stubConfigFetch();
        localStorage.setItem("accessToken", JSON.stringify("session-token"));
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        const instance = await fetchAxiosConfig();
        await instance.get("users/");

        expect(fakeAdapter.mock.calls[0][0].headers.Authorization).toBe("Bearer session-token");
    });

    it("reads the session token at request time, not when the instance is created", async () => {
        stubConfigFetch();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig();

        await instance.get("before-login");
        localStorage.setItem("accessToken", JSON.stringify("session-token"));
        await instance.get("after-login");

        expect(fakeAdapter.mock.calls.map(([config]) => config.headers.Authorization))
            .toEqual([undefined, "Bearer session-token"]);
    });

    it("sends no Authorization header when there is no session token", async () => {
        stubConfigFetch();
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        const instance = await fetchAxiosConfig();
        await instance.get("users/");

        expect(fakeAdapter.mock.calls[0][0].headers.Authorization).toBeUndefined();
    });

    it("keeps an explicit Authorization header when there is no session token", async () => {
        stubConfigFetch();
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        const instance = await fetchAxiosConfig();
        await instance.post("authenticate", {}, { headers: { Authorization: "Bearer backend-token" } });

        expect(fakeAdapter.mock.calls[0][0].headers.Authorization).toBe("Bearer backend-token");
    });

    it("replaces an explicit Authorization header with the stored session token", async () => {
        stubConfigFetch();
        localStorage.setItem("accessToken", JSON.stringify("session-token"));
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        const instance = await fetchAxiosConfig();
        await instance.post("authenticate", {}, { headers: { Authorization: "Bearer backend-token" } });

        expect(fakeAdapter.mock.calls[0][0].headers.Authorization).toBe("Bearer session-token");
    });

    it("on 401 clears the session token, alerts the unauthorized message and calls onUnauthorized", async () => {
        stubConfigFetch();
        localStorage.setItem("accessToken", JSON.stringify("session-token"));
        const alert = vi.fn();
        const onUnauthorized = vi.fn();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert, onUnauthorized);
        failWith(401);

        await expect(instance.get("users/")).rejects.toMatchObject({ response: { status: 401 } });

        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(alert).toHaveBeenCalledWith("danger", "Unauthorized message");
        expect(onUnauthorized).toHaveBeenCalledTimes(1);
    });

    it("sends the request without Authorization when the stored session token is unreadable", async () => {
        // #440: prima la richiesta falliva con un'eccezione prima di partire.
        vi.spyOn(console, "error").mockImplementation(() => {});
        stubConfigFetch();
        localStorage.setItem("accessToken", "{not json");
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig();

        await instance.get("users/");

        expect(fakeAdapter.mock.calls[0][0].headers.Authorization).toBeUndefined();
    });

    it("on 401 the cleared session token reaches every mounted useAuthStorage, even if onUnauthorized keeps the user in", async () => {
        // #440: un onUnauthorized della host app che non fa il logout non lascia una credenziale
        // rifiutata nello state dei componenti montati.
        stubConfigFetch();
        localStorage.setItem("accessToken", JSON.stringify("session-token"));
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        // Reimportato dopo vi.resetModules: condivide il session store dell'istanza axios.
        const { useAuthStorage } = await import("../hooks/auth/useAuthStorage.jsx");
        const { result } = renderHook(() => useAuthStorage());
        const instance = await fetchAxiosConfig(vi.fn(), () => {});
        failWith(401);

        await expect(instance.get("users/")).rejects.toMatchObject({ response: { status: 401 } });

        await waitFor(() => expect(result.current.token).toBeNull());
    });

    it("on 404 alerts the not-found message and passes the error to onNotFound", async () => {
        stubConfigFetch();
        localStorage.setItem("accessToken", JSON.stringify("session-token"));
        const alert = vi.fn();
        const onNotFound = vi.fn();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert, undefined, onNotFound);
        failWith(404);

        await expect(instance.get("users/1")).rejects.toMatchObject({ response: { status: 404 } });

        expect(alert).toHaveBeenCalledWith("danger", "Not found message");
        expect(onNotFound).toHaveBeenCalledWith(expect.objectContaining({ response: expect.objectContaining({ status: 404 }) }));
        expect(localStorage.getItem("accessToken")).toBe(JSON.stringify("session-token"));
    });

    it("on any other status alerts the default message with status and backend error, and calls onGenericError", async () => {
        stubConfigFetch();
        const alert = vi.fn();
        const onGenericError = vi.fn();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert, undefined, undefined, onGenericError);
        failWith(500, { error: "Database down" });

        await expect(instance.get("users/")).rejects.toMatchObject({ response: { status: 500 } });

        expect(alert).toHaveBeenCalledWith("danger", "Generic error 500 Database down");
        expect(onGenericError).toHaveBeenCalledWith(expect.objectContaining({ response: expect.objectContaining({ status: 500 }) }));
    });

    it("on any other status without a backend error alerts the default message with the status only", async () => {
        stubConfigFetch();
        const alert = vi.fn();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert);
        failWith(503);

        await expect(instance.get("users/")).rejects.toMatchObject({ response: { status: 503 } });

        expect(alert).toHaveBeenCalledWith("danger", "Generic error 503 ");
    });

    it("on an error response without a status alerts the default message alone", async () => {
        stubConfigFetch();
        const alert = vi.fn();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert);
        failWith(undefined);

        await expect(instance.get("users/")).rejects.toHaveProperty("response");

        expect(alert).toHaveBeenCalledWith("danger", "Generic error  ");
    });

    it("on any other status with a null body still alerts and rejects the original error (#88)", async () => {
        stubConfigFetch();
        const alert = vi.fn();
        const onGenericError = vi.fn();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert, undefined, undefined, onGenericError);
        failWith(502, null);

        await expect(instance.get("users/")).rejects.toMatchObject({ response: { status: 502 } });

        expect(alert).toHaveBeenCalledWith("danger", "Generic error 502 ");
        expect(onGenericError).toHaveBeenCalledTimes(1);
        expect(onGenericError).toHaveBeenCalledWith(expect.objectContaining({ response: expect.objectContaining({ status: 502 }) }));
    });

    it("rejects without alerting when the request fails with no response", async () => {
        stubConfigFetch();
        const alert = vi.fn();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert);
        fakeAdapter.mockRejectedValueOnce(new Error("Network Error"));

        await expect(instance.get("users/")).rejects.toThrow("Network Error");

        expect(alert).not.toHaveBeenCalled();
    });

    it("works without callbacks", async () => {
        stubConfigFetch();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig();
        failWith(401);
        failWith(404);
        failWith(500);

        await expect(instance.get("a")).rejects.toMatchObject({ response: { status: 401 } });
        await expect(instance.get("b")).rejects.toMatchObject({ response: { status: 404 } });
        await expect(instance.get("c")).rejects.toMatchObject({ response: { status: 500 } });
    });

    it("fetches config.json once across sequential calls", async () => {
        const fetchMock = stubConfigFetch();
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        await fetchAxiosConfig();
        await fetchAxiosConfig();

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("fetches config.json once when several calls run concurrently (#231)", async () => {
        const fetchMock = stubConfigFetch();
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        const instances = await Promise.all([fetchAxiosConfig(), fetchAxiosConfig(), fetchAxiosConfig()]);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        instances.forEach((instance) => expect(instance.defaults.baseURL).toBe(CONFIG.baseUri));
    });

    it("runs the callbacks of the call that returned the instance, not the first caller's (#231)", async () => {
        stubConfigFetch();
        const first = { alert: vi.fn(), onUnauthorized: vi.fn(), onNotFound: vi.fn(), onGenericError: vi.fn() };
        const second = { alert: vi.fn(), onUnauthorized: vi.fn(), onNotFound: vi.fn(), onGenericError: vi.fn() };
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const firstInstance = await fetchAxiosConfig(first.alert, first.onUnauthorized, first.onNotFound, first.onGenericError);
        const instance = await fetchAxiosConfig(second.alert, second.onUnauthorized, second.onNotFound, second.onGenericError);
        failWith(401);
        failWith(404);
        failWith(500);

        await expect(instance.get("a")).rejects.toMatchObject({ response: { status: 401 } });
        await expect(instance.get("b")).rejects.toMatchObject({ response: { status: 404 } });
        await expect(instance.get("c")).rejects.toMatchObject({ response: { status: 500 } });

        expect(second.onUnauthorized).toHaveBeenCalledTimes(1);
        expect(second.onNotFound).toHaveBeenCalledTimes(1);
        expect(second.onGenericError).toHaveBeenCalledTimes(1);
        expect(second.alert).toHaveBeenCalledWith("danger", "Unauthorized message");
        expect(second.alert).toHaveBeenCalledWith("danger", "Not found message");
        Object.values(first).forEach((callback) => expect(callback).not.toHaveBeenCalled());

        failWith(401);
        await expect(firstInstance.get("d")).rejects.toMatchObject({ response: { status: 401 } });

        expect(first.onUnauthorized).toHaveBeenCalledTimes(1);
        expect(second.onUnauthorized).toHaveBeenCalledTimes(1);
    });

    it("returns undefined and logs the error when config.json cannot be read", async () => {
        stubConfigFetch(new Error("404 config.json"));
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        await expect(fetchAxiosConfig()).resolves.toBeUndefined();

        expect(consoleError).toHaveBeenCalledWith(expect.objectContaining({ message: "404 config.json" }));
    });

    it("retries loading config.json after a failed attempt", async () => {
        const fetchMock = stubConfigFetch();
        fetchMock.mockRejectedValueOnce(new Error("offline"));
        vi.spyOn(console, "error").mockImplementation(() => {});
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        await fetchAxiosConfig();
        const instance = await fetchAxiosConfig();

        expect(instance).toBeDefined();
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("fetches config.json again on the next call after a load without axiosErrors (#231)", async () => {
        const fetchMock = stubConfigFetch();
        fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ error: "Service unavailable" }) });
        vi.spyOn(console, "error").mockImplementation(() => {});
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        await expect(fetchAxiosConfig()).resolves.toBeUndefined();
        const instance = await fetchAxiosConfig();

        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(instance.defaults.baseURL).toBe(CONFIG.baseUri);
    });

    it("calls onTokenRenewed with the Token header of a 2xx response", async () => {
        stubConfigFetch();
        const onTokenRenewed = vi.fn();
        fakeAdapter.mockImplementationOnce(async (config) => ({ ...respond(config), headers: { Token: "renewed-jwt" } })); // secret-check: allow (token di test finto)
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(undefined, undefined, undefined, undefined, { onTokenRenewed });

        await instance.get("reservations");

        expect(onTokenRenewed).toHaveBeenCalledWith("renewed-jwt");
    });

    it("does not call onTokenRenewed without a Token header or on an error response", async () => {
        stubConfigFetch();
        const onTokenRenewed = vi.fn();
        fakeAdapter.mockImplementationOnce(async (config) => respond(config));
        fakeAdapter.mockImplementationOnce(async (config) => {
            const error = httpError(config, 500);
            error.response.headers = { Token: "error-jwt" }; // secret-check: allow (token di test finto)
            throw error;
        });
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(vi.fn(), vi.fn(), undefined, vi.fn(), { onTokenRenewed });

        await instance.get("no-header");
        await instance.get("failed").catch(() => {});

        expect(onTokenRenewed).not.toHaveBeenCalled();
    });

    it("leaves the response untouched when called with four arguments", async () => {
        stubConfigFetch();
        fakeAdapter.mockImplementationOnce(async (config) => ({ ...respond(config, { ok: true }), headers: { Token: "renewed-jwt" } })); // secret-check: allow (token di test finto)
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(vi.fn(), vi.fn(), vi.fn(), vi.fn());

        const res = await instance.get("reservations");

        expect(res.data).toEqual({ ok: true });
        expect(res.headers.get("token")).toBe("renewed-jwt");
    });

    it("shows the text getErrorMessage returns verbatim, without the status suffix", async () => {
        stubConfigFetch();
        const alert = vi.fn();
        const getErrorMessage = vi.fn(() => "Prenotazione non disponibile");
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert, vi.fn(), vi.fn(), vi.fn(), { getErrorMessage });
        failWith(422);

        await instance.get("a").catch(() => {});

        expect(alert).toHaveBeenCalledTimes(1);
        expect(alert).toHaveBeenCalledWith("danger", "Prenotazione non disponibile");
        expect(getErrorMessage).toHaveBeenCalledWith(422, expect.objectContaining({ response: expect.objectContaining({ status: 422 }) }));
    });

    it.each([null, ""])("shows no alert when getErrorMessage returns %j, and still runs the callbacks", async (silent) => {
        stubConfigFetch();
        const alert = vi.fn();
        const unauthorized = vi.fn();
        const notFound = vi.fn();
        const generic = vi.fn();
        localStorage.setItem("accessToken", JSON.stringify("stored-token"));
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert, unauthorized, notFound, generic, { getErrorMessage: () => silent });
        failWith(401);
        failWith(404);
        failWith(500);

        await expect(instance.get("a")).rejects.toMatchObject({ response: { status: 401 } });
        await expect(instance.get("b")).rejects.toMatchObject({ response: { status: 404 } });
        await expect(instance.get("c")).rejects.toMatchObject({ response: { status: 500 } });

        expect(alert).not.toHaveBeenCalled();
        expect(unauthorized).toHaveBeenCalledTimes(1);
        expect(notFound).toHaveBeenCalledTimes(1);
        expect(generic).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem("accessToken")).toBeNull();
    });

    it("falls back to the config.json text of each category when getErrorMessage returns undefined", async () => {
        stubConfigFetch();
        const alert = vi.fn();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert, vi.fn(), vi.fn(), vi.fn(), { getErrorMessage: () => undefined });
        failWith(401);
        failWith(404);
        failWith(500, { error: "boom" });

        await instance.get("a").catch(() => {});
        await instance.get("b").catch(() => {});
        await instance.get("c").catch(() => {});

        expect(alert.mock.calls).toEqual([
            ["danger", "Unauthorized message"],
            ["danger", "Not found message"],
            ["danger", "Generic error 500 boom"],
        ]);
    });
    it("skips the alert, the token removal and the callbacks of an error response when isStale() says its session ended (#269)", async () => {
        stubConfigFetch();
        const alert = vi.fn();
        const unauthorized = vi.fn();
        const notFound = vi.fn();
        const generic = vi.fn();
        localStorage.setItem("accessToken", JSON.stringify("new-session-token"));
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert, unauthorized, notFound, generic, { isStale: () => true });
        failWith(401);
        failWith(404);
        failWith(500);

        await expect(instance.get("a")).rejects.toMatchObject({ response: { status: 401 } });
        await expect(instance.get("b")).rejects.toMatchObject({ response: { status: 404 } });
        await expect(instance.get("c")).rejects.toMatchObject({ response: { status: 500 } });

        expect(alert).not.toHaveBeenCalled();
        expect(unauthorized).not.toHaveBeenCalled();
        expect(notFound).not.toHaveBeenCalled();
        expect(generic).not.toHaveBeenCalled();
        expect(JSON.parse(localStorage.getItem("accessToken"))).toBe("new-session-token");
    });
    it("does not call onTokenRenewed when isStale() says the response's session ended, and returns the response (#269)", async () => {
        stubConfigFetch();
        const onTokenRenewed = vi.fn();
        fakeAdapter.mockImplementationOnce(async (config) => ({ ...respond(config, { ok: true }), headers: { Token: "renewed-jwt" } })); // secret-check: allow (token di test finto)
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(undefined, undefined, undefined, undefined, { onTokenRenewed, isStale: () => true });

        const res = await instance.get("heartbeat");

        expect(onTokenRenewed).not.toHaveBeenCalled();
        expect(res.data).toEqual({ ok: true });
    });

    it("keeps every side effect when isStale() returns false (#269)", async () => {
        stubConfigFetch();
        const alert = vi.fn();
        const unauthorized = vi.fn();
        const onTokenRenewed = vi.fn();
        localStorage.setItem("accessToken", JSON.stringify("session-token"));
        fakeAdapter.mockImplementationOnce(async (config) => ({ ...respond(config), headers: { Token: "renewed-jwt" } })); // secret-check: allow (token di test finto)
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        const instance = await fetchAxiosConfig(alert, unauthorized, undefined, undefined, { onTokenRenewed, isStale: () => false });

        await instance.get("heartbeat");
        failWith(401);
        await instance.get("heartbeat").catch(() => {});

        expect(onTokenRenewed).toHaveBeenCalledWith("renewed-jwt");
        expect(alert).toHaveBeenCalledWith("danger", "Unauthorized message");
        expect(unauthorized).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem("accessToken")).toBeNull();
    });

    describe("effective config passed in options.config (ADR 0014)", () => {
        const DEVICE = {
            baseUri: "https://device-backend.test/api/",
            axiosErrors: {
                unauthorized: "Device unauthorized",
                notFound: "Device not found",
                defaultMessage: "Device generic error",
            },
        };

        it("sends requests to the baseUri of the passed config without fetching config.json", async () => {
            const fetchMock = stubConfigFetch();
            const fetchAxiosConfig = await loadFetchAxiosConfig();

            const instance = await fetchAxiosConfig(undefined, undefined, undefined, undefined, { config: DEVICE });
            await instance.get("users/");

            expect(fetchMock).not.toHaveBeenCalled();
            expect(fakeAdapter.mock.calls[0][0].baseURL).toBe(DEVICE.baseUri);
        });

        it("alerts the axiosErrors texts of the passed config", async () => {
            stubConfigFetch();
            const alert = vi.fn();
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig(alert, undefined, undefined, undefined, { config: DEVICE });

            failWith(404);
            await expect(instance.get("missing/")).rejects.toMatchObject({ response: { status: 404 } });

            expect(alert).toHaveBeenCalledWith("danger", "Device not found");
        });

        it("sends the session token only to the trusted origins of the passed config", async () => {
            stubConfigFetch();
            localStorage.setItem("accessToken", JSON.stringify("session-token"));
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig(undefined, undefined, undefined, undefined, {
                config: { ...DEVICE, trustedOrigins: ["https://reports.test"] },
            });

            await instance.get("users/");
            await instance.get("https://reports.test/summary");
            await instance.get("https://third-party.test/rates");

            expect([0, 1, 2].map((call) => fakeAdapter.mock.calls[call][0].headers.Authorization))
                .toEqual(["Bearer session-token", "Bearer session-token", undefined]);
        });

        it("returns undefined and logs the error when the passed config has no axiosErrors", async () => {
            const fetchMock = stubConfigFetch();
            const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
            const fetchAxiosConfig = await loadFetchAxiosConfig();

            await expect(fetchAxiosConfig(undefined, undefined, undefined, undefined, {
                config: { baseUri: DEVICE.baseUri },
            })).resolves.toBeUndefined();

            expect(consoleError).toHaveBeenCalledTimes(1);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("without a config warns once per page load that 1.0.0 requires it, and keeps reading config.json (#474)", async () => {
            const fetchMock = stubConfigFetch();
            const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
            const fetchAxiosConfig = await loadFetchAxiosConfig();

            await fetchAxiosConfig();
            const instance = await fetchAxiosConfig(undefined, undefined, undefined, undefined, { getErrorMessage: () => null });
            await instance.get("users/");

            expect(consoleWarn).toHaveBeenCalledTimes(1);
            expect(consoleWarn).toHaveBeenCalledWith(expect.stringMatching(/fetchAxiosConfig.*\{ config: useConfig\(\) \}.*1\.0\.0/));
            expect(fetchMock).toHaveBeenCalledWith("/config.json");
            expect(fakeAdapter.mock.calls[0][0].baseURL).toBe(CONFIG.baseUri);
        });

        it("does not warn when the config is passed (#474)", async () => {
            stubConfigFetch();
            const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
            const fetchAxiosConfig = await loadFetchAxiosConfig();

            await fetchAxiosConfig(undefined, undefined, undefined, undefined, { config: DEVICE });

            expect(consoleWarn).not.toHaveBeenCalled();
        });
    });

    describe("trusted origins (ADR 0012)", () => {
        const withTrustedOrigins = (trustedOrigins) => ({ ...CONFIG, trustedOrigins });

        beforeEach(() => {
            localStorage.setItem("accessToken", JSON.stringify("session-token"));
        });

        const sentAuthorization = (call = 0) => fakeAdapter.mock.calls[call][0].headers.Authorization;

        it("sends a request to an untrusted origin without the session token, and it succeeds", async () => {
            stubConfigFetch(withTrustedOrigins([]));
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig();

            const res = await instance.get("https://third-party.test/rates", { headers: { Authorization: "Bearer explicit" } });

            expect(res.status).toBe(200);
            expect(sentAuthorization()).toBeUndefined();
        });

        it("strips an explicit Authorization header in any casing from a request to an untrusted origin", async () => {
            stubConfigFetch(withTrustedOrigins([]));
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig();

            await instance.get("https://third-party.test/rates", { headers: { authorization: "Bearer explicit" } });

            const sentHeaders = fakeAdapter.mock.calls[0][0].headers;
            expect(Object.keys(sentHeaders.toJSON()).map((name) => name.toLowerCase())).not.toContain("authorization");
        });

        it("keeps the instance working with an unparseable baseUri: only listed origins are trusted", async () => {
            stubConfigFetch({ ...withTrustedOrigins(["https://reports.test"]), baseUri: "https://[not-a-host/" });
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig();

            await instance.get("https://reports.test/summary");
            await instance.get("https://third-party.test/rates");

            expect([0, 1].map(sentAuthorization)).toEqual(["Bearer session-token", undefined]);
        });

        it("sends the session token to the baseUri origin, by relative or absolute URL", async () => {
            stubConfigFetch(withTrustedOrigins([]));
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig();

            await instance.get("users/");
            await instance.get("https://backend.test/other/path");
            await instance.get("https://backend.test:443/api/v2/users/");

            expect([0, 1, 2].map(sentAuthorization)).toEqual(Array(3).fill("Bearer session-token"));
        });

        it("sends the session token to a listed origin, compared by scheme, host and port", async () => {
            stubConfigFetch(withTrustedOrigins(["HTTPS://Reports.test:443/any/path/"]));
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig();

            await instance.get("https://reports.test/api/summary");
            await instance.get("http://reports.test/api/summary");
            await instance.get("https://reports.test:8443/api/summary");
            await instance.get("//reports.evil.test/api/summary");

            expect([0, 1, 2, 3].map(sentAuthorization)).toEqual(["Bearer session-token", undefined, undefined, undefined]);
        });

        it("adopts a renewed session token only from a trusted origin", async () => {
            stubConfigFetch(withTrustedOrigins(["https://reports.test"]));
            const onTokenRenewed = vi.fn();
            fakeAdapter.mockImplementation(async (config) => ({ ...respond(config), headers: { Token: `jwt-from-${config.url}` } })); // secret-check: allow (token di test finto)
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig(undefined, undefined, undefined, undefined, { onTokenRenewed });

            await instance.get("https://third-party.test/rates");
            await instance.get("heartbeat");
            await instance.get("https://reports.test/summary");

            expect(onTokenRenewed.mock.calls).toEqual([["jwt-from-heartbeat"], ["jwt-from-https://reports.test/summary"]]);
        });

        it("ignores each invalid entry with one warning and keeps the valid ones", async () => {
            const config = withTrustedOrigins(["not an origin", "mailto:ops@reports.test", "https://reports.test"]);
            stubConfigFetch(config);
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig(undefined, undefined, undefined, undefined, { config });

            await instance.get("users/");
            await instance.get("https://reports.test/summary");
            await instance.get("https://third-party.test/rates");

            expect([0, 1, 2].map(sentAuthorization)).toEqual(["Bearer session-token", "Bearer session-token", undefined]);
            expect(warn).toHaveBeenCalledTimes(2);
            expect(warn.mock.calls[0].join(" ")).toContain("not an origin");
            expect(warn.mock.calls[1].join(" ")).toContain("mailto:ops@reports.test");
        });

        it.each([
            ["null", null],
            ["a string", "https://reports.test"],
        ])("treats trustedOrigins set to %s as an empty list, with one warning", async (_label, value) => {
            const config = withTrustedOrigins(value);
            stubConfigFetch(config);
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig(undefined, undefined, undefined, undefined, { config });

            await instance.get("users/");
            await instance.get("https://reports.test/summary");

            expect([0, 1].map(sentAuthorization)).toEqual(["Bearer session-token", undefined]);
            expect(warn).toHaveBeenCalledTimes(1);
        });

        it("without trustedOrigins sends the session token to every origin and adopts a renewed token from any origin, as before", async () => {
            stubConfigFetch();
            const onTokenRenewed = vi.fn();
            fakeAdapter.mockImplementation(async (config) => ({ ...respond(config), headers: { Token: "third-party-jwt" } })); // secret-check: allow (token di test finto)
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig(undefined, undefined, undefined, undefined, { onTokenRenewed });

            await instance.get("https://third-party.test/rates");

            expect(sentAuthorization()).toBe("Bearer session-token");
            expect(onTokenRenewed).toHaveBeenCalledWith("third-party-jwt");
        });

        it("treats a request URL that cannot be parsed as untrusted", async () => {
            stubConfigFetch(withTrustedOrigins([]));
            const fetchAxiosConfig = await loadFetchAxiosConfig();
            const instance = await fetchAxiosConfig();

            await instance.get("https://[not-a-host/rates");

            expect(sentAuthorization()).toBeUndefined();
        });
    });
});
