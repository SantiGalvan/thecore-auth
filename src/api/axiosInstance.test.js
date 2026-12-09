import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { AxiosError } from "axios";

const appConfig = {
    baseUri: "https://api.example.test",
    axiosErrors: {
        unauthorized: "Session expired",
        notFound: "Not found",
        defaultMessage: "Error",
    },
};

const respondWith = (status) => (config) =>
    Promise.reject(
        new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, null, {
            status,
            data: {},
            headers: {},
            config,
        })
    );

const loadModule = async () => (await import("./axiosInstance.js")).fetchAxiosConfig;

describe("fetchAxiosConfig", () => {
    beforeEach(() => {
        vi.resetModules();
        localStorage.clear();
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ json: async () => appConfig }));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("runs the callbacks of the call that returned the instance, not the first caller's", async () => {
        const fetchAxiosConfig = await loadModule();
        const first = { alert: vi.fn(), unauthorized: vi.fn(), notFound: vi.fn(), generic: vi.fn() };
        const second = { alert: vi.fn(), unauthorized: vi.fn(), notFound: vi.fn(), generic: vi.fn() };

        const firstInstance = await fetchAxiosConfig(first.alert, first.unauthorized, first.notFound, first.generic);
        const axios = await fetchAxiosConfig(second.alert, second.unauthorized, second.notFound, second.generic);

        await expect(axios.get("/a", { adapter: respondWith(401) })).rejects.toBeInstanceOf(AxiosError);
        await expect(axios.get("/b", { adapter: respondWith(404) })).rejects.toBeInstanceOf(AxiosError);
        await expect(axios.get("/c", { adapter: respondWith(500) })).rejects.toBeInstanceOf(AxiosError);

        expect(second.unauthorized).toHaveBeenCalledTimes(1);
        expect(second.notFound).toHaveBeenCalledTimes(1);
        expect(second.generic).toHaveBeenCalledTimes(1);
        expect(second.alert).toHaveBeenCalledWith("danger", "Session expired");
        expect(second.alert).toHaveBeenCalledWith("danger", "Not found");
        expect(first.unauthorized).not.toHaveBeenCalled();
        expect(first.notFound).not.toHaveBeenCalled();
        expect(first.generic).not.toHaveBeenCalled();
        expect(first.alert).not.toHaveBeenCalled();

        await expect(firstInstance.get("/d", { adapter: respondWith(401) })).rejects.toBeInstanceOf(AxiosError);

        expect(first.unauthorized).toHaveBeenCalledTimes(1);
        expect(second.unauthorized).toHaveBeenCalledTimes(1);
    });

    it("fetches /config.json once when several calls run concurrently", async () => {
        const fetchAxiosConfig = await loadModule();

        const instances = await Promise.all([fetchAxiosConfig(), fetchAxiosConfig(), fetchAxiosConfig()]);

        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch).toHaveBeenCalledWith("/config.json");
        instances.forEach((axios) => expect(axios.defaults.baseURL).toBe("https://api.example.test"));
    });

    it("fetches /config.json once across sequential calls", async () => {
        const fetchAxiosConfig = await loadModule();

        await fetchAxiosConfig();
        await fetchAxiosConfig();

        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("fetches /config.json again on the next call after a failed load", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
        const fetchAxiosConfig = await loadModule();

        await expect(fetchAxiosConfig()).resolves.toBeUndefined();
        const axios = await fetchAxiosConfig();

        expect(fetch).toHaveBeenCalledTimes(2);
        expect(axios.defaults.baseURL).toBe("https://api.example.test");
    });

    it("sends the access token stored at request time as a Bearer header", async () => {
        const fetchAxiosConfig = await loadModule();
        const axios = await fetchAxiosConfig();
        const sentHeaders = [];
        const captureHeaders = (config) => {
            sentHeaders.push(config.headers.Authorization);
            return Promise.resolve({ status: 200, data: {}, headers: {}, config });
        };

        await axios.get("/before-login", { adapter: captureHeaders });
        localStorage.setItem("accessToken", JSON.stringify("jwt-123"));
        await axios.get("/after-login", { adapter: captureHeaders });

        expect(sentHeaders).toEqual([undefined, "Bearer jwt-123"]);
    });

    it("fetches /config.json again on the next call after a load without axiosErrors", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        fetch.mockResolvedValueOnce({ json: async () => ({ error: "Service unavailable" }) });
        const fetchAxiosConfig = await loadModule();

        await expect(fetchAxiosConfig()).resolves.toBeUndefined();
        const axios = await fetchAxiosConfig();

        expect(fetch).toHaveBeenCalledTimes(2);
        expect(axios.defaults.baseURL).toBe("https://api.example.test");
    });

    it("calls onTokenRenewed with the Token header of a 2xx response", async () => {
        const fetchAxiosConfig = await loadModule();
        const onTokenRenewed = vi.fn();
        const axios = await fetchAxiosConfig(undefined, undefined, undefined, undefined, { onTokenRenewed });

        await axios.get("/reservations", {
            adapter: (config) => Promise.resolve({ status: 200, data: {}, headers: { Token: "renewed-jwt" }, config }), // secret-check: allow (fake test token)
        });

        expect(onTokenRenewed).toHaveBeenCalledWith("renewed-jwt");
    });

    it("does not call onTokenRenewed without a Token header or on an error response", async () => {
        const fetchAxiosConfig = await loadModule();
        const onTokenRenewed = vi.fn();
        const axios = await fetchAxiosConfig(vi.fn(), vi.fn(), undefined, vi.fn(), { onTokenRenewed });

        await axios.get("/no-header", {
            adapter: (config) => Promise.resolve({ status: 200, data: {}, headers: {}, config }),
        });
        await axios
            .get("/failed", {
                adapter: (config) =>
                    Promise.reject(
                        new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, null, {
                            status: 500,
                            data: {},
                            headers: { Token: "error-jwt" }, // secret-check: allow (fake test token)
                            config,
                        })
                    ),
            })
            .catch(() => {});

        expect(onTokenRenewed).not.toHaveBeenCalled();
    });

    it("leaves the response untouched when called with four arguments", async () => {
        const fetchAxiosConfig = await loadModule();
        const axios = await fetchAxiosConfig(vi.fn(), vi.fn(), vi.fn(), vi.fn());

        const res = await axios.get("/reservations", {
            adapter: (config) => Promise.resolve({ status: 200, data: { ok: true }, headers: { Token: "renewed-jwt" }, config }), // secret-check: allow (fake test token)
        });

        expect(res.data).toEqual({ ok: true });
        expect(res.headers.get("token")).toBe("renewed-jwt");
    });

    it("shows the text getErrorMessage returns verbatim, without the status suffix", async () => {
        const fetchAxiosConfig = await loadModule();
        const alert = vi.fn();
        const getErrorMessage = vi.fn(() => "Prenotazione non disponibile");
        const axios = await fetchAxiosConfig(alert, vi.fn(), vi.fn(), vi.fn(), { getErrorMessage });

        await axios.get("/a", { adapter: respondWith(422) }).catch(() => {});

        expect(alert).toHaveBeenCalledTimes(1);
        expect(alert).toHaveBeenCalledWith("danger", "Prenotazione non disponibile");
        expect(getErrorMessage).toHaveBeenCalledWith(422, expect.any(AxiosError));
    });

    it.each([null, ""])("shows no alert when getErrorMessage returns %j, and still runs the callbacks", async (silent) => {
        const fetchAxiosConfig = await loadModule();
        const alert = vi.fn();
        const unauthorized = vi.fn();
        const notFound = vi.fn();
        const generic = vi.fn();
        localStorage.setItem("accessToken", JSON.stringify("stored-token"));
        const axios = await fetchAxiosConfig(alert, unauthorized, notFound, generic, { getErrorMessage: () => silent });

        await expect(axios.get("/a", { adapter: respondWith(401) })).rejects.toBeInstanceOf(AxiosError);
        await expect(axios.get("/b", { adapter: respondWith(404) })).rejects.toBeInstanceOf(AxiosError);
        await expect(axios.get("/c", { adapter: respondWith(500) })).rejects.toBeInstanceOf(AxiosError);

        expect(alert).not.toHaveBeenCalled();
        expect(unauthorized).toHaveBeenCalledTimes(1);
        expect(notFound).toHaveBeenCalledTimes(1);
        expect(generic).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem("accessToken")).toBeNull();
    });

    it("falls back to the config.json text of each category when getErrorMessage returns undefined", async () => {
        const fetchAxiosConfig = await loadModule();
        const alert = vi.fn();
        const axios = await fetchAxiosConfig(alert, vi.fn(), vi.fn(), vi.fn(), { getErrorMessage: () => undefined });
        const respondWithBody = (config) =>
            Promise.reject(new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, null, {
                status: 500, data: { error: "boom" }, headers: {}, config,
            }));

        await axios.get("/a", { adapter: respondWith(401) }).catch(() => {});
        await axios.get("/b", { adapter: respondWith(404) }).catch(() => {});
        await axios.get("/c", { adapter: respondWithBody }).catch(() => {});

        expect(alert.mock.calls).toEqual([
            ["danger", "Session expired"],
            ["danger", "Not found"],
            ["danger", "Error 500 boom"],
        ]);
    });
});
