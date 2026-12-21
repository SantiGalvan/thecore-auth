import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import axios, { AxiosError } from "axios";
import { AuthProvider } from "./AuthContext";
import { useAuth } from "./useAuth.js";
import { spyConsoleOutput } from "../../test/console.js";

// Rinnovo del token dalla response (ADR 0005), esercitato tramite AuthProvider con il
// vero modulo axios e JWT veri: viene stubbato solo l'adapter di rete.

vi.mock("react-router-dom", () => ({
    useNavigate: () => vi.fn(),
}));

const { config, defaultConfig } = vi.hoisted(() => {
    const defaultConfig = {
        heartbeatEndpoint: "/heartbeat",
        firstPrivatePath: "/dashboard/",
        infiniteSession: false,
        timeDeducted: 0,
        authenticatedEndpoint: "/login",
        autoLogin: false,
        setCurrentDate: vi.fn(),
        isDebug: false,
        backendToken: null,
        useCustomLoginTimeout: false,
        stopLoaderOnFinish: true,
        customLoginTimeout: 0,
        tokenLog: false,
        timerInfiniteSession: undefined,
        renewTokenFromResponse: true,
        // L'effective config porta baseUri e axiosErrors: AuthProvider lo passa a ogni istanza (ADR 0014).
        baseUri: "https://api.example.test",
        axiosErrors: { unauthorized: "Session expired", notFound: "Not found", defaultMessage: "Error" },
    };
    return { config: { ...defaultConfig }, defaultConfig };
});

vi.mock("../config/useConfig.js", () => ({
    useConfig: () => config,
}));

vi.mock("../loading/useLoading.js", () => ({
    useLoading: () => ({ setIsLoading: vi.fn(), showLoadingFor: vi.fn() }),
}));

const { activeAlert } = vi.hoisted(() => ({ activeAlert: vi.fn() }));

vi.mock("../alert/useAlert.js", () => ({
    useAlert: () => ({ setShowAlert: vi.fn(), activeAlert }),
}));

const base64Url = (value) =>
    btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

const makeJwt = (payload) => `${base64Url({ alg: "HS256", typ: "JWT" })}.${base64Url(payload)}.signature`;

const nowInSeconds = () => Math.floor(Date.now() / 1000);

// Un session token che scade tra `seconds` secondi.
const tokenExpiringIn = (seconds) => makeJwt({ sub: "42", exp: nowInSeconds() + seconds });

const MINUTE = 60 * 1000;

const storedToken = () => JSON.parse(localStorage.getItem("accessToken"));

// Ogni richiesta passa da questo adapter: `nextResponse` decide cosa
// risponde il backend, `requestedUrls` registra cosa è stato chiesto.
let nextResponse;
let requestedUrls;

const stubAdapter = (requestConfig) => {
    requestedUrls.push(requestConfig.url);
    const { status = 200, headers = {}, data = {} } = nextResponse(requestConfig);
    const response = { status, data, headers, config: requestConfig };

    if (status >= 200 && status < 300) return Promise.resolve(response);
    return Promise.reject(new AxiosError("Request failed", "ERR_BAD_RESPONSE", requestConfig, null, response));
};

const renderAuth = () => renderHook(() => useAuth(), { wrapper: AuthProvider });

const requestWith = async (auth, response) => {
    nextResponse = () => response;
    const instance = await act(() => auth.result.current.createAxiosInstances());
    await act(async () => {
        await instance.get("/reservations").catch(() => {});
    });
};

describe("AuthProvider - response token renewal", () => {
    let originalAdapter;

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
        Object.keys(config).forEach((key) => delete config[key]);
        Object.assign(config, defaultConfig);
        activeAlert.mockClear();
        localStorage.clear();
        requestedUrls = [];
        nextResponse = () => ({});
        originalAdapter = axios.defaults.adapter;
        axios.defaults.adapter = stubAdapter;
    });

    afterEach(() => {
        axios.defaults.adapter = originalAdapter;
        vi.unstubAllGlobals();
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("moves the expiring-session logout to the exp of the token a response carries, without a heartbeat", async () => {
        const firstToken = tokenExpiringIn(60);
        const renewedToken = tokenExpiringIn(60 * 60);
        localStorage.setItem("accessToken", JSON.stringify(firstToken));
        const auth = renderAuth();

        await requestWith(auth, { headers: { Token: renewedToken } });
        await act(async () => vi.advanceTimersByTime(2 * MINUTE));

        expect(auth.result.current.isAuthenticated).toBe(true);
        expect(storedToken()).toBe(renewedToken);
        expect(activeAlert).not.toHaveBeenCalledWith("danger", "Sessione scaduta");

        await act(async () => vi.advanceTimersByTime(60 * MINUTE));

        expect(auth.result.current.isAuthenticated).toBe(false);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
        expect(requestedUrls).not.toContain("/heartbeat");
    });

    it.each([
        ["has no Token header", () => ({ headers: {} })],
        ["carries the current token", (current) => ({ headers: { Token: current } })],
        ["carries a token that is not a JWT", () => ({ headers: { Token: "not-a-jwt" } })], // secret-check: allow (token di test finto)
        ["carries a JWT without exp", () => ({ headers: { Token: makeJwt({ sub: "42" }) } })],
        ["carries an already expired JWT", () => ({ headers: { Token: makeJwt({ sub: "42", exp: nowInSeconds() - 10 }) } })],
        ["is not 2xx", () => ({ status: 500, headers: { Token: tokenExpiringIn(60 * 60) } })],
    ])("keeps the current session token when the response %s", async (_, buildResponse) => {
        const firstToken = tokenExpiringIn(60);
        localStorage.setItem("accessToken", JSON.stringify(firstToken));
        const auth = renderAuth();

        await requestWith(auth, buildResponse(firstToken));

        expect(storedToken()).toBe(firstToken);
        expect(auth.result.current.isAuthenticated).toBe(true);

        await act(async () => vi.advanceTimersByTime(2 * MINUTE));

        expect(auth.result.current.isAuthenticated).toBe(false);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("never prints a renewed or an unusable response token, even with tokenLog and isDebug on (#377)", async () => {
        config.tokenLog = true;
        config.isDebug = true;
        const consoleOutput = spyConsoleOutput();
        const firstToken = tokenExpiringIn(60);
        localStorage.setItem("accessToken", JSON.stringify(firstToken));
        const auth = renderAuth();

        const unusable = makeJwt({ sub: "42" });
        await requestWith(auth, { headers: { Token: unusable } });
        const renewed = tokenExpiringIn(60 * 60);
        await requestWith(auth, { headers: { Token: renewed } });

        expect(storedToken()).toBe(renewed);
        [firstToken, unusable, renewed].forEach((token) => expect(consoleOutput()).not.toContain(token));
    });

    it("does not store a token when no session token is stored", async () => {
        const auth = renderAuth();

        await requestWith(auth, { headers: { Token: tokenExpiringIn(60 * 60) } });

        expect(storedToken()).toBeNull();
        expect(auth.result.current.isAuthenticated).toBe(false);
    });

    it("ignores a response token when the stored session token became unreadable during the request", async () => {
        localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(60)));
        const auth = renderAuth();

        await requestWith(auth, {
            get headers() {
                // Un'altra tab o script ha sovrascritto lo slot mentre la richiesta era in corso.
                localStorage.setItem("accessToken", "{not json");
                return { Token: tokenExpiringIn(60 * 60) };
            },
        });

        expect(localStorage.getItem("accessToken")).toBe("{not json");
    });

    it("never replaces the backend token, even with autologin off", async () => {
        config.backendToken = "backend-token"; // secret-check: allow (token di test finto)
        localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(60)));
        const auth = renderAuth();

        await requestWith(auth, {
            get headers() {
                // Il backend token è arrivato nello slot mentre la richiesta era in corso.
                localStorage.setItem("accessToken", JSON.stringify("backend-token"));
                return { Token: tokenExpiringIn(60 * 60) };
            },
        });

        expect(storedToken()).toBe("backend-token");
    });

    it("does not store a token from a response that arrives after a logout", async () => {
        localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(60)));
        const auth = renderAuth();
        const instance = await act(() => auth.result.current.createAxiosInstances());

        act(() => auth.result.current.logout());
        nextResponse = () => ({ headers: { Token: tokenExpiringIn(60 * 60) } });
        await act(async () => {
            await instance.get("/reservations");
        });

        expect(storedToken()).toBeNull();
        expect(auth.result.current.isAuthenticated).toBe(false);
    });

    it("never replaces the backend token of an autologin installation", async () => {
        config.autoLogin = true;
        config.backendToken = "backend-token"; // secret-check: allow (token di test finto)
        nextResponse = (requestConfig) =>
            requestConfig.url === "/heartbeat" ? { data: { id: 7 } } : {};
        const auth = renderAuth();
        await act(async () => {});
        expect(storedToken()).toBe("backend-token");

        await requestWith(auth, { headers: { Token: tokenExpiringIn(60 * 60) } });

        expect(storedToken()).toBe("backend-token");
        expect(auth.result.current.isAuthenticated).toBe(true);
    });

    // Una sessione del credential login fallback ha un session token e si comporta come su
    // un'installazione senza autologin: il rinnovo la segue (#438, ADR 0005).
    it("renews the session token of a credential login fallback session", async () => {
        config.autoLogin = true;
        config.autoLoginCredentialFallback = true;
        config.backendToken = "backend-token"; // secret-check: allow (token di test finto)
        const firstToken = tokenExpiringIn(60);
        const renewedToken = tokenExpiringIn(60 * 60);
        localStorage.setItem("accessToken", JSON.stringify(firstToken));
        const auth = renderAuth();

        await requestWith(auth, { headers: { Token: renewedToken } });
        await act(async () => vi.advanceTimersByTime(2 * MINUTE));

        expect(storedToken()).toBe(renewedToken);
        expect(auth.result.current.isAuthenticated).toBe(true);
        expect(activeAlert).not.toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("does not replace a stored session token that expired while the request was in flight", async () => {
        localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(60)));
        const auth = renderAuth();
        const expiredToken = makeJwt({ sub: "42", exp: nowInSeconds() - 1 });

        await requestWith(auth, {
            // Il getter gira mentre l'adapter costruisce la response: il token salvato scade
            // mentre la richiesta è in corso, prima che l'interceptor legga l'header Token.
            get headers() {
                localStorage.setItem("accessToken", JSON.stringify(expiredToken));
                return { Token: tokenExpiringIn(60 * 60) };
            },
        });

        expect(storedToken()).toBe(expiredToken);
    });

    it.each([
        ["absent", undefined],
        ["false", false],
    ])("keeps today's behaviour when renewTokenFromResponse is %s", async (_, value) => {
        config.renewTokenFromResponse = value;
        const firstToken = tokenExpiringIn(60);
        localStorage.setItem("accessToken", JSON.stringify(firstToken));
        const auth = renderAuth();

        await requestWith(auth, { headers: { Token: tokenExpiringIn(60 * 60) } });

        expect(storedToken()).toBe(firstToken);

        await act(async () => vi.advanceTimersByTime(2 * MINUTE));

        expect(auth.result.current.isAuthenticated).toBe(false);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("still logs out on a 401", async () => {
        localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(60)));
        const auth = renderAuth();

        await requestWith(auth, { status: 401, headers: { Token: tokenExpiringIn(60 * 60) } });

        expect(auth.result.current.isAuthenticated).toBe(false);
        expect(storedToken()).toBeNull();
    });
});

describe("AuthProvider - heartbeat answered after its session ended (#269)", () => {
    let originalAdapter;
    let heartbeat;

    // La richiesta di heartbeat resta in corso finché il test non la risolve.
    const pendingAdapter = (requestConfig) => new Promise((resolve, reject) => {
        heartbeat = {
            answer: ({ status = 200, headers = {}, data = {} }) => {
                const response = { status, data, headers, config: requestConfig };
                if (status >= 200 && status < 300) resolve(response);
                else reject(new AxiosError("Request failed", "ERR_BAD_RESPONSE", requestConfig, null, response));
            },
        };
    });

    // La sessione A invia un heartbeat; la sessione B viene salvata mentre è in corso.
    const heartbeatInFlightThenNewSession = async () => {
        localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(60 * 60)));
        const auth = renderAuth();
        const heartbeatDone = auth.result.current.fetchHeartbeat();
        await vi.waitFor(() => expect(heartbeat).toBeDefined());
        const newSessionToken = tokenExpiringIn(2 * 60 * 60);
        localStorage.setItem("accessToken", JSON.stringify(newSessionToken));
        return { auth, heartbeatDone, newSessionToken };
    };

    beforeEach(() => {
        Object.keys(config).forEach((key) => delete config[key]);
        Object.assign(config, defaultConfig);
        activeAlert.mockClear();
        localStorage.clear();
        heartbeat = undefined;
        originalAdapter = axios.defaults.adapter;
        axios.defaults.adapter = pendingAdapter;
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        axios.defaults.adapter = originalAdapter;
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("keeps the new session and shows no alert when the stale heartbeat gets a 401", async () => {
        const { auth, heartbeatDone, newSessionToken } = await heartbeatInFlightThenNewSession();

        heartbeat.answer({ status: 401 });
        await act(() => heartbeatDone);

        expect(storedToken()).toBe(newSessionToken);
        expect(auth.result.current.isAuthenticated).toBe(true);
        expect(activeAlert).not.toHaveBeenCalled();
    });

    it("shows no alert when the stale heartbeat gets another error", async () => {
        const { heartbeatDone, newSessionToken } = await heartbeatInFlightThenNewSession();

        heartbeat.answer({ status: 500 });
        await act(() => heartbeatDone);

        expect(storedToken()).toBe(newSessionToken);
        expect(activeAlert).not.toHaveBeenCalled();
    });

    it("does not replace the new session token with the stale heartbeat's renewed one", async () => {
        const { heartbeatDone, newSessionToken } = await heartbeatInFlightThenNewSession();

        heartbeat.answer({ headers: { Token: tokenExpiringIn(60 * 60) } });
        await act(() => heartbeatDone);

        expect(storedToken()).toBe(newSessionToken);
    });

    it("shows no alert when the heartbeat gets an error after a logout", async () => {
        localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(60 * 60)));
        const auth = renderAuth();
        const heartbeatDone = auth.result.current.fetchHeartbeat();
        await vi.waitFor(() => expect(heartbeat).toBeDefined());
        act(() => auth.result.current.logout());

        heartbeat.answer({ status: 500 });
        await act(() => heartbeatDone);

        expect(storedToken()).toBeNull();
        expect(auth.result.current.isAuthenticated).toBe(false);
        expect(activeAlert).not.toHaveBeenCalled();
    });

    it("still logs out with the alert when the heartbeat of the current session gets a 401", async () => {
        localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(60 * 60)));
        const auth = renderAuth();
        const heartbeatDone = auth.result.current.fetchHeartbeat();
        await vi.waitFor(() => expect(heartbeat).toBeDefined());

        heartbeat.answer({ status: 401 });
        await act(() => heartbeatDone);

        expect(storedToken()).toBeNull();
        expect(auth.result.current.isAuthenticated).toBe(false);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Session expired");
    });
});
