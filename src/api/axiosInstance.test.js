import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fakeAdapter, httpError, respond, stubFetch } from "../test/network.js";

// Seam S1: the real axios library and its real interceptors run against a fake fakeAdapter.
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

// The instance is cached at module level: re-import a fresh module for every test.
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

    it("creates the instance once and reuses it without fetching config.json again", async () => {
        const fetchMock = stubConfigFetch();
        const fetchAxiosConfig = await loadFetchAxiosConfig();

        const first = await fetchAxiosConfig();
        const second = await fetchAxiosConfig();

        expect(second).toBe(first);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("keeps the callbacks of the first call: later callbacks are ignored", async () => {
        stubConfigFetch();
        const firstAlert = vi.fn();
        const laterAlert = vi.fn();
        const fetchAxiosConfig = await loadFetchAxiosConfig();
        await fetchAxiosConfig(firstAlert);
        const instance = await fetchAxiosConfig(laterAlert);
        failWith(404);

        await expect(instance.get("users/1")).rejects.toMatchObject({ response: { status: 404 } });

        expect(firstAlert).toHaveBeenCalledWith("danger", "Not found message");
        expect(laterAlert).not.toHaveBeenCalled();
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
});
