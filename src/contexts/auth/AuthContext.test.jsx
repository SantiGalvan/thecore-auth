import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { AuthProvider } from "./AuthContext";
import { useAuth } from "./useAuth.js";
import { useAuthStorage } from "../../hooks/auth/useAuthStorage.jsx";
import { fetchAxiosConfig } from "../../api/axiosInstance.js";
import { jwtDecode } from "jwt-decode";
import { AxiosError } from "axios";
import { spyConsoleOutput } from "../../test/console.js";

// Fake condivisi dei collaboratori (seam S3), così un test può leggere cosa gli ha chiesto il provider.
const fakes = vi.hoisted(() => ({
    config: {},
    navigate: vi.fn(),
    setIsLoading: vi.fn(),
    showLoadingFor: vi.fn(),
    setShowAlert: vi.fn(),
    activeAlert: vi.fn(),
}));

const BASE_CONFIG = {
    heartbeatEndpoint: "/heartbeat",
    firstPrivatePath: "/dashboard/",
    infiniteSession: false,
    timeDeducted: 0,
    authenticatedEndpoint: "/login",
    autoLogin: false,
    setCurrentDate: () => "",
    isDebug: false,
    backendToken: null,
    useCustomLoginTimeout: false,
    stopLoaderOnFinish: true,
    customLoginTimeout: 0,
    tokenLog: false,
    timerInfiniteSession: undefined,
};

vi.mock("react-router-dom", () => ({
    useNavigate: () => fakes.navigate,
}));

vi.mock("../config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));

vi.mock("../loading/useLoading.js", () => ({
    useLoading: () => ({ setIsLoading: fakes.setIsLoading, showLoadingFor: fakes.showLoadingFor }),
}));

vi.mock("../alert/useAlert.js", () => ({
    useAlert: () => ({ setShowAlert: fakes.setShowAlert, activeAlert: fakes.activeAlert }),
}));

vi.mock("../../api/axiosInstance.js", () => ({
    fetchAxiosConfig: vi.fn(),
}));

vi.mock("jwt-decode", () => ({
    jwtDecode: vi.fn(),
}));

const { jwtDecode: realJwtDecode } = await vi.importActual("jwt-decode");

// Orologio fisso, su un secondo intero così le durate dei token risultano esatte.
const NOW = 1_700_000_000_000;
const NOW_SECONDS = NOW / 1000;

const base64Url = (value) => btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

// Un JWT non firmato: il package si limita a decodificarlo, non verifica mai la firma.
const makeJwt = (payload) => `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url(payload)}.signature`;

// Un session token che scade `seconds` secondi dopo l'ora corrente (finta).
const sessionTokenExpiringIn = (seconds) => makeJwt({ exp: Math.floor(Date.now() / 1000) + seconds });

const storeSessionToken = (token) => localStorage.setItem("accessToken", JSON.stringify(token));
const storedSessionToken = () => JSON.parse(localStorage.getItem("accessToken"));
const storeUser = (user) => localStorage.setItem("user", JSON.stringify(user));

// L'istanza axios che fetchAxiosConfig fornisce (seam S2).
const fakeAxios = ({ post = vi.fn(), get = vi.fn() } = {}) => {
    const instance = { post, get };
    fetchAxiosConfig.mockResolvedValue(instance);
    return instance;
};

const renderAuth = () => renderHook(() => useAuth(), { wrapper: AuthProvider });

// Lascia risolvere le promise in sospeso ed esegue i timer scaduti fino a quel momento.
const advance = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

// Una response di login riuscito: un session token valido per `seconds`, e l'utente.
const loginResponse = (seconds = 3600, user = { id: 42 }) =>
    vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(seconds) }, data: user });

// Registra, per il describe chiamante, l'orologio finto a NOW e una console silenziata per gli
// errori e i warning che il provider logga nei suoi percorsi di errore.
const withFakeClockAndQuietConsole = () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });
};

const givenConfig = (values) => {
    fakes.config = { ...BASE_CONFIG, ...values };
};

beforeEach(() => {
    localStorage.clear();
    givenConfig({});
    Object.values(fakes).forEach((fake) => typeof fake === "function" && fake.mockClear());
    fetchAxiosConfig.mockReset();
    jwtDecode.mockReset();
    jwtDecode.mockImplementation(realJwtDecode);
});

const defineReadyState = (value) => {
    Object.defineProperty(document, "readyState", { value, configurable: true });
};

describe("AuthProvider - window 'load' listener", () => {
    beforeEach(() => {
        localStorage.clear();
        defineReadyState("loading");
    });

    afterEach(() => {
        vi.restoreAllMocks();
        defineReadyState("complete");
    });

    it("does not revert a login that completes before the deferred window load event fires", async () => {
        jwtDecode.mockImplementation((token) => {
            if (token === "fresh-token") {
                return { exp: Math.floor(Date.now() / 1000) + 3600 };
            }
            throw new Error(`unexpected token passed to jwtDecode: ${token}`);
        });

        fetchAxiosConfig.mockResolvedValue({
            post: vi.fn().mockResolvedValue({
                headers: { token: "fresh-token" },
                data: { id: 42, name: "Mario" },
            }),
            get: vi.fn(),
        });

        // AuthProvider si monta qui, mentre `document.readyState` è ancora
        // "loading" (simula la finestra lenta di hard reload prima che
        // scatti l'evento nativo `load`): così registra il listener invece
        // di eseguire il controllo in modo sincrono.
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        await act(async () => {
            await result.current.login(null, { username: "mario", password: "secret" });
        });

        expect(result.current.isAuthenticated).toBe(true);
        expect(JSON.parse(localStorage.getItem("accessToken"))).toBe("fresh-token");

        // L'evento nativo `load` differito finalmente scatta, DOPO che il login
        // è già andato a buon fine.
        act(() => {
            window.dispatchEvent(new Event("load"));
        });

        expect(result.current.isAuthenticated).toBe(true);
        expect(JSON.parse(localStorage.getItem("accessToken"))).toBe("fresh-token");
    });

    it("still logs out via the load listener when the token becomes invalid before the deferred load event fires", () => {
        localStorage.setItem("accessToken", JSON.stringify("token-that-will-expire"));

        let tokenIsValid = true;
        jwtDecode.mockImplementation(() => {
            const currentTime = Math.floor(Date.now() / 1000);
            return { exp: tokenIsValid ? currentTime + 3600 : currentTime - 1 };
        });

        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        // Valido al momento del mount -> il controllo al mount NON deve fare logout.
        expect(result.current.isAuthenticated).toBe(true);

        // Il token scade mentre l'hard reload (lento) sta ancora scaricando gli asset.
        tokenIsValid = false;

        act(() => {
            window.dispatchEvent(new Event("load"));
        });

        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
    });
});

describe("AuthProvider - window 'load' listener after autologin", () => {
    withFakeClockAndQuietConsole();

    beforeEach(() => {
        givenConfig({ autoLogin: true, backendToken: "installation-backend-token" }); // Placeholder, non una credenziale. secret-check: allow
        defineReadyState("loading");
    });

    afterEach(() => {
        defineReadyState("complete");
    });

    it("keeps the user logged in when the deferred load event checks the stored backend token (#97)", async () => {
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        storeSessionToken("installation-backend-token");
        storeUser({ id: 7 });
        const { result } = renderAuth();

        act(() => {
            window.dispatchEvent(new Event("load"));
        });
        await advance();

        expect(result.current.isAuthenticated).toBe(true);
        expect(storedSessionToken()).toBe("installation-backend-token");
        expect(axios.get).not.toHaveBeenCalled();
        expect(fakes.navigate).not.toHaveBeenCalled();
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("keeps an autologin that completes before the deferred load event (#97)", async () => {
        fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        const { result } = renderAuth();
        await advance();
        expect(result.current.isAuthenticated).toBe(true);

        act(() => {
            window.dispatchEvent(new Event("load"));
        });

        expect(result.current.isAuthenticated).toBe(true);
        expect(storedSessionToken()).toBe("installation-backend-token");
    });
});

describe("AuthProvider - login with credentials", () => {
    withFakeClockAndQuietConsole();

    it("logs the user in and sends them to their landing page", async () => {
        const sessionToken = sessionTokenExpiringIn(3600);
        const axios = fakeAxios({
            post: vi.fn().mockResolvedValue({ headers: { token: sessionToken }, data: { id: 42, name: "Mario" } }),
        });
        const { result } = renderAuth();

        await act(() => result.current.login(null, { email: "mario@example.test", password: "secret" }));

        expect(axios.post).toHaveBeenCalledWith("/login", { auth: { email: "mario@example.test", password: "secret" } });
        expect(result.current.isAuthenticated).toBe(true);
        expect(storedSessionToken()).toBe(sessionToken);
        expect(JSON.parse(localStorage.getItem("user"))).toEqual({ id: 42, name: "Mario" });
        expect(fakes.navigate).toHaveBeenCalledWith("/dashboard/42");
    });

    it("stops the browser from submitting the login form", async () => {
        fakeAxios({ post: loginResponse() });
        const { result } = renderAuth();
        const submitEvent = { preventDefault: vi.fn() };

        await act(() => result.current.login(submitEvent, { email: "mario@example.test", password: "secret" }));

        expect(submitEvent.preventDefault).toHaveBeenCalled();
    });

    it("hides the current alert and shows the loader until the login ends", async () => {
        fakeAxios({ post: loginResponse() });
        const { result } = renderAuth();

        await act(() => result.current.login(null, {}));

        expect(fakes.setShowAlert).toHaveBeenCalledWith(false);
        expect(fakes.setIsLoading.mock.calls).toEqual([[true], [false]]);
    });

    it("leaves the loader on after the login when stopLoaderOnFinish is off", async () => {
        givenConfig({ stopLoaderOnFinish: false });
        fakeAxios({ post: loginResponse() });
        const { result } = renderAuth();

        await act(() => result.current.login(null, {}));

        expect(fakes.setIsLoading.mock.calls).toEqual([[true]]);
    });

    it("shows the loader for the custom login timeout when one is configured", async () => {
        givenConfig({ useCustomLoginTimeout: true, customLoginTimeout: 2000 });
        fakeAxios({ post: loginResponse() });
        const { result } = renderAuth();

        await act(() => result.current.login(null, {}));

        expect(fakes.showLoadingFor).toHaveBeenCalledWith(2000);
        expect(fakes.setIsLoading).not.toHaveBeenCalled();
    });

    it("keeps the user logged out and hides the loader when the login fails", async () => {
        fakeAxios({ post: vi.fn().mockRejectedValue(new Error("Request failed with status code 401")) });
        const { result } = renderAuth();

        await act(() => result.current.login(null, { email: "mario@example.test", password: "wrong" }));

        expect(result.current.isAuthenticated).toBe(false);
        expect(storedSessionToken()).toBeNull();
        expect(fakes.navigate).not.toHaveBeenCalled();
        expect(fakes.setIsLoading).toHaveBeenLastCalledWith(false);
    });

    it("keeps the user logged out when the login response carries no session token", async () => {
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: {}, data: { id: 42 } }) });
        const { result } = renderAuth();

        await act(() => result.current.login(null, {}));

        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.navigate).not.toHaveBeenCalled();
    });

    it.each([
        ["true when the user is authenticated", () => Promise.resolve({ headers: { token: sessionTokenExpiringIn(3600) }, data: { id: 42 } }), true],
        ["false when the request fails", () => Promise.reject(new Error("Request failed with status code 401")), false],
        ["false when the response carries no session token", () => Promise.resolve({ headers: {}, data: { id: 42 } }), false],
    ])("resolves %s (#109)", async (_, answer, isLoggedIn) => {
        fakeAxios({ post: vi.fn(answer) });
        const { result } = renderAuth();
        let outcome;

        await act(async () => { outcome = await result.current.login(null, {}); });

        expect(outcome).toBe(isLoggedIn);
    });

    it("gives the axios instance the alert and a 401 handler that logs the user out", async () => {
        fakeAxios({ post: loginResponse() });
        const { result } = renderAuth();
        await act(() => result.current.login(null, {}));

        const [alert, onUnauthorized] = fetchAxiosConfig.mock.calls[0];
        expect(alert).toBe(fakes.activeAlert);
        act(() => onUnauthorized());

        expect(result.current.isAuthenticated).toBe(false);
        expect(storedSessionToken()).toBeNull();
    });
});

describe("AuthProvider - logout", () => {
    withFakeClockAndQuietConsole();

    it("ends the session and forgets the session token and the user", async () => {
        fakeAxios({ post: loginResponse() });
        const { result } = renderAuth();
        await act(() => result.current.login(null, {}));

        act(() => result.current.logout());

        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(localStorage.getItem("user")).toBeNull();
    });
});

describe("useAuth", () => {
    withFakeClockAndQuietConsole();

    it("throws outside an AuthProvider", () => {
        expect(() => renderHook(() => useAuth())).toThrow("Non sei dentro al Auth Provider");
    });
});

describe("AuthProvider - session token check on page reload", () => {
    withFakeClockAndQuietConsole();

    it("keeps the user logged in when the stored session token is still valid", () => {
        const sessionToken = sessionTokenExpiringIn(600);
        storeSessionToken(sessionToken);

        const { result } = renderAuth();

        expect(result.current.isAuthenticated).toBe(true);
        expect(storedSessionToken()).toBe(sessionToken);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("starts logged out when no session token is stored", () => {
        const { result } = renderAuth();

        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it.each([
        ["has expired", () => makeJwt({ exp: NOW_SECONDS - 1 })],
        ["is malformed", () => "not-a-jwt"],
        ["has no expiry", () => makeJwt({ sub: "42" })],
    ])("logs the user out with an alert when the stored session token %s", (_, token) => {
        storeSessionToken(token());
        localStorage.setItem("user", JSON.stringify({ id: 42 }));

        const { result } = renderAuth();

        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(localStorage.getItem("user")).toBeNull();
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", expect.any(String));
    });

    it.each([
        ["is malformed", () => "not-a-jwt"],
        ["has no expiry", () => makeJwt({ sub: "42" })],
    ])("tells the user the stored session token is invalid when it %s", (_, token) => {
        storeSessionToken(token());

        renderAuth();

        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Token non valido");
    });

    // La sessione è terminata, il token non è corrotto (#105).
    it("tells a returning user whose stored session token has expired that the session expired (#105)", () => {
        storeSessionToken(makeJwt({ exp: NOW_SECONDS - 1 }));

        renderAuth();

        expect(fakes.activeAlert).toHaveBeenCalledTimes(1);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    // Ogni controllo considera il token scaduto dal suo secondo exp in poi (#170).
    it("tells a returning user whose stored session token expires this second that the session expired, once (#170)", () => {
        storeSessionToken(makeJwt({ exp: NOW_SECONDS }));

        const { result } = renderAuth();

        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).toHaveBeenCalledTimes(1);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });
});

describe("AuthProvider - session token expiry", () => {
    withFakeClockAndQuietConsole();

    it("tells the host app how long until the session token must be renewed", () => {
        givenConfig({ timeDeducted: 60_000 });
        const { result } = renderAuth();

        expect(result.current.getTokenExpiry(sessionTokenExpiringIn(600))).toBe(540_000);
    });

    it("getTokenExpiry returns nothing and ends the session with the session expired alert for an expired session token (#105, #230)", () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderAuth();

        let expiry;
        act(() => { expiry = result.current.getTokenExpiry(sessionTokenExpiringIn(-1)); });

        expect(expiry).toBeUndefined();
        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("getTokenExpiry returns nothing and keeps the session when there is no session token at all (#230)", () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderAuth();
        act(() => result.current.logout());
        fakes.activeAlert.mockClear();

        expect(result.current.getTokenExpiry()).toBeUndefined();
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("getTokenExpiry returns nothing and ends the session with an alert for an invalid session token (#230)", () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderAuth();

        let expiry;
        act(() => { expiry = result.current.getTokenExpiry("not-a-jwt"); });

        expect(expiry).toBeUndefined();
        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Token non valido");
    });

    it.each([
        ["valid", () => sessionTokenExpiringIn(600), true],
        ["expired", () => makeJwt({ exp: NOW_SECONDS - 1 }), false],
        // RFC 7519: un token non va accettato al momento del suo exp o dopo, come fanno gli altri controlli (#170).
        ["just-expired", () => makeJwt({ exp: NOW_SECONDS }), false],
        ["expiry-less", () => makeJwt({ sub: "42" }), false],
        ["malformed", () => "not-a-jwt", false],
        ["missing", () => null, false],
    ])("tells the host app whether a %s session token is valid", (_, token, valid) => {
        const { result } = renderAuth();

        expect(result.current.checkTokenValidity(token())).toBe(valid);
    });

    it("ends an expiring session with an alert when its session token expires", async () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderAuth();

        await advance(599_999);
        expect(result.current.isAuthenticated).toBe(true);

        await advance(1);
        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("ends an expiring session started by a login when its session token expires", async () => {
        fakeAxios({ post: loginResponse(300) });
        const { result } = renderAuth();
        await act(() => result.current.login(null, {}));

        await advance(299_999);
        expect(result.current.isAuthenticated).toBe(true);

        await advance(1);
        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    // Bug #104: il timer della sessione con scadenza veniva armato prima con la durata di sessione del render precedente
    // (ancora nessuna: un delay undefined, che scatta come 0 ms), cancellato solo dal re-render successivo.
    // Anche React e act armano i propri timer (seam S4), con callback native bound: quelli restano
    // esclusi, così un timer di sessione di 0 ms fa comunque fallire il controllo.
    const isNativeCallback = (callback) => /\[native code\]/.test(String(callback));
    const expectOnlySessionTimersOf = (setTimeoutSpy, lifetime) => {
        const delays = setTimeoutSpy.mock.calls
            .filter(([callback]) => !isNativeCallback(callback))
            .map(([, delay]) => delay);
        expect(delays.length).toBeGreaterThan(0);
        expect(new Set(delays)).toEqual(new Set([lifetime]));
    };

    it("arms the expiring-session timer only with the session token's lifetime after a login (#104)", async () => {
        fakeAxios({ post: loginResponse(300) });
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
        const { result } = renderAuth();

        await act(() => result.current.login(null, {}));

        expectOnlySessionTimersOf(setTimeoutSpy, 300_000);
    });

    it("arms the expiring-session timer only with the stored session token's lifetime on page load (#104)", () => {
        storeSessionToken(sessionTokenExpiringIn(300));
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");

        renderAuth();

        expectOnlySessionTimersOf(setTimeoutSpy, 300_000);
    });

    it("re-arms the expiring-session timer only with the renewed session token's lifetime (#104)", async () => {
        storeSessionToken(sessionTokenExpiringIn(300));
        fakeAxios({ get: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(600) } }) });
        const { result } = renderAuth();
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");

        await act(() => result.current.fetchHeartbeat());

        expectOnlySessionTimersOf(setTimeoutSpy, 600_000);
    });

    it("ignores the renewal lead time in an expiring session", async () => {
        givenConfig({ timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderAuth();

        await advance(599_999);

        expect(result.current.isAuthenticated).toBe(true);
    });
});

describe("AuthProvider - infinite session", () => {
    withFakeClockAndQuietConsole();

    // Un act per ogni periodo di anticipo del rinnovo: React ri-renderizza solo quando un act finisce, quindi un unico
    // avanzamento lungo continuerebbe a far scattare l'interval del primo render.
    const advanceRenewalPeriods = async (count) => {
        for (let period = 0; period < count; period++) await advance(540_000);
    };

    // Un heartbeat che risponde a ogni chiamata con un nuovo session token valido per altri `seconds` secondi.
    const renewingHeartbeat = (seconds, issuedTokens = []) =>
        vi.fn().mockImplementation(async () => {
            const token = makeJwt({ exp: Math.floor(Date.now() / 1000) + seconds, renewal: issuedTokens.length + 1 });
            issuedTokens.push(token);
            return { headers: { token }, data: { id: 42 } };
        });

    it("renews the session token through the heartbeat one renewal lead time before it expires", async () => {
        givenConfig({ infiniteSession: true, timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const issuedTokens = [];
        const axios = fakeAxios({ get: renewingHeartbeat(600, issuedTokens) });
        const { result } = renderAuth();

        await advance(539_999);
        expect(axios.get).not.toHaveBeenCalled();

        await advance(1);
        expect(axios.get).toHaveBeenCalledWith("/heartbeat");
        expect(storedSessionToken()).toBe(issuedTokens[0]);
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("keeps the session alive past the first session token's expiry", async () => {
        givenConfig({ infiniteSession: true, timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const axios = fakeAxios({ get: renewingHeartbeat(600) });
        const { result } = renderAuth();

        await advanceRenewalPeriods(3);

        expect(axios.get).toHaveBeenCalledTimes(3);
        expect(result.current.isAuthenticated).toBe(true);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("logs the user out with the session expired alert when the heartbeat returns no session token (#98)", async () => {
        givenConfig({ infiniteSession: true, timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ headers: {}, data: { id: 42 } }) });
        const { result } = renderAuth();

        await advance(540_000);
        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(fakes.activeAlert).toHaveBeenCalledTimes(1);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");

        await advanceRenewalPeriods(2);
        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(fakes.activeAlert).toHaveBeenCalledTimes(1);
    });

    it("calls the heartbeat at the fixed interval when timerInfiniteSession is set", async () => {
        givenConfig({ infiniteSession: true, timeDeducted: 60_000, timerInfiniteSession: 30_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const axios = fakeAxios({ get: renewingHeartbeat(600) });
        renderAuth();

        await advance(29_999);
        expect(axios.get).not.toHaveBeenCalled();

        await advance(1);
        expect(axios.get).toHaveBeenCalledTimes(1);
    });

    it("logs the user out and stops the heartbeat when the heartbeat fails", async () => {
        givenConfig({ infiniteSession: true, timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const axios = fakeAxios({ get: vi.fn().mockRejectedValue(new Error("Network Error")) });
        const { result } = renderAuth();

        await advance(540_000);
        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();

        await advanceRenewalPeriods(2);
        expect(axios.get).toHaveBeenCalledTimes(1);
    });

    // Una sessione infinita il cui primo heartbeat è in corso: il test lo risolve a mano
    // (resolve / reject) dopo aver cambiato la sessione.
    const renderWithHeartbeatInFlight = async ({ post } = {}) => {
        givenConfig({ infiniteSession: true, timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const heartbeat = {};
        heartbeat.get = vi.fn(() => new Promise((resolve, reject) => {
            heartbeat.resolve = resolve;
            heartbeat.reject = reject;
        }));
        fakeAxios({ get: heartbeat.get, post });
        const { result } = renderAuth();
        await advance(540_000);
        expect(heartbeat.get).toHaveBeenCalledTimes(1);
        return { result, heartbeat };
    };

    it("does not restore the session when a heartbeat answers after logout (#265)", async () => {
        const { result, heartbeat } = await renderWithHeartbeatInFlight();

        act(() => result.current.logout());
        heartbeat.resolve({ headers: { token: sessionTokenExpiringIn(600) }, data: { id: 42 } });
        await advance();

        expect(storedSessionToken()).toBeNull();
        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).not.toHaveBeenCalled();

        await advanceRenewalPeriods(2);
        expect(heartbeat.get).toHaveBeenCalledTimes(1);
    });

    it("does not show the session expired alert when a heartbeat without a session token answers after logout (#265)", async () => {
        const { result, heartbeat } = await renderWithHeartbeatInFlight();

        act(() => result.current.logout());
        heartbeat.resolve({ headers: {}, data: { id: 42 } });
        await advance();

        expect(storedSessionToken()).toBeNull();
        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("does not overwrite a session token stored while the heartbeat was in flight (#265)", async () => {
        const newSessionToken = sessionTokenExpiringIn(3600);
        const { result, heartbeat } = await renderWithHeartbeatInFlight({
            post: vi.fn().mockResolvedValue({ headers: { token: newSessionToken }, data: { id: 7 } }),
        });

        await act(() => result.current.login(null, {}));
        heartbeat.resolve({ headers: { token: sessionTokenExpiringIn(600) }, data: { id: 42 } });
        await advance();

        expect(storedSessionToken()).toBe(newSessionToken);
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("does not log out a session stored while a failing heartbeat was in flight (#265)", async () => {
        const newSessionToken = sessionTokenExpiringIn(3600);
        const { result, heartbeat } = await renderWithHeartbeatInFlight({
            post: vi.fn().mockResolvedValue({ headers: { token: newSessionToken }, data: { id: 7 } }),
        });

        await act(() => result.current.login(null, {}));
        heartbeat.reject(new Error("Network Error"));
        await advance();

        expect(storedSessionToken()).toBe(newSessionToken);
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("adopts the heartbeat's session token when a login landed before the heartbeat was sent (#265)", async () => {
        givenConfig({ infiniteSession: true, timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const renewedToken = sessionTokenExpiringIn(600);
        const instance = { get: vi.fn().mockResolvedValue({ headers: { token: renewedToken }, data: { id: 7 } }) };
        let loadConfig;
        fetchAxiosConfig.mockReturnValue(new Promise((resolve) => { loadConfig = resolve; }));
        const { result } = renderAuth();

        const heartbeatDone = result.current.fetchHeartbeat();
        storeSessionToken(sessionTokenExpiringIn(3600));
        loadConfig(instance);
        await act(() => heartbeatDone);

        expect(storedSessionToken()).toBe(renewedToken);
    });
});

describe("AuthProvider - autologin", () => {
    withFakeClockAndQuietConsole();

    beforeEach(() => {
        givenConfig({ autoLogin: true, backendToken: "installation-backend-token" }); // Placeholder, non una credenziale. secret-check: allow
    });

    it("logs the user in with the backend token and sends them to their landing page", async () => {
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7, name: "Kiosk" } }) });
        const { result } = renderAuth();

        await advance();

        expect(axios.get).toHaveBeenCalledWith("/heartbeat", {
            headers: { Authorization: "Bearer installation-backend-token" },
        });
        expect(result.current.isAuthenticated).toBe(true);
        expect(JSON.parse(localStorage.getItem("user"))).toEqual({ id: 7, name: "Kiosk" });
        expect(fakes.navigate).toHaveBeenCalledWith("/dashboard/7");
        expect(result.current.autoLoginError).toBeNull();
    });

    it("sends one autologin request when the provider mounts (#96)", async () => {
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        renderAuth();

        await advance();

        expect(axios.get).toHaveBeenCalledTimes(1);
    });

    it("exposes the error and stops retrying when autologin fails", async () => {
        const error = new Error("Request failed with status code 401");
        const axios = fakeAxios({ get: vi.fn().mockRejectedValue(error) });
        const { result } = renderAuth();

        await advance(60_000);

        expect(result.current.autoLoginError).toBe(error);
        expect(result.current.isAuthenticated).toBe(false);
        const attempts = axios.get.mock.calls.length;
        await advance(60_000);
        expect(axios.get).toHaveBeenCalledTimes(attempts);
    });

    it("exposes an error when the autologin response carries no user", async () => {
        fakeAxios({ get: vi.fn().mockResolvedValue({ data: null }) });
        const { result } = renderAuth();

        await advance();

        expect(result.current.autoLoginError).toEqual(new Error("Risposta del server non valida."));
        expect(result.current.isAuthenticated).toBe(false);
    });

    // Lo slot accessToken contiene la credenziale corrente: l'interceptor axios la invia (#97).
    it("stores the backend token under accessToken after autologin", async () => {
        fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        renderAuth();

        await advance();

        expect(storedSessionToken()).toBe("installation-backend-token");
    });

    it("does not treat the backend token as an invalid session token in getTokenExpiry (#97)", async () => {
        fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        const { result } = renderAuth();
        await advance();

        // Senza argomenti, getTokenExpiry controlla la credenziale salvata: qui il backend token.
        let expiry;
        act(() => { expiry = result.current.getTokenExpiry(); });

        expect(expiry).toBeUndefined();
        expect(result.current.isAuthenticated).toBe(true);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("accepts the backend token as valid when autologin is on (#97)", () => {
        const { result } = renderAuth();

        expect(result.current.checkTokenValidity("installation-backend-token")).toBe(true);
        expect(console.warn).not.toHaveBeenCalled();
        expect(console.error).not.toHaveBeenCalled();
    });

    it("treats the backend token as an invalid session token when autologin is off (#97)", () => {
        givenConfig({ autoLogin: false, backendToken: "installation-backend-token" }); // Placeholder, non una credenziale. secret-check: allow
        const { result } = renderAuth();

        expect(result.current.checkTokenValidity("installation-backend-token")).toBe(false);
    });

    it("keeps the user logged in on the reloaded page, with no new autologin, when the backend token and the user are stored (#97)", async () => {
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        storeSessionToken("installation-backend-token");
        storeUser({ id: 7 });

        const { result } = renderAuth();
        await advance();

        expect(result.current.isAuthenticated).toBe(true);
        expect(axios.get).not.toHaveBeenCalled();
        expect(fakes.navigate).not.toHaveBeenCalled();
        expect(storedSessionToken()).toBe("installation-backend-token");
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("runs autologin on reload when the backend token is stored without a user (#97)", async () => {
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        storeSessionToken("installation-backend-token");

        const { result } = renderAuth();
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(result.current.isAuthenticated).toBe(true);
        expect(JSON.parse(localStorage.getItem("user"))).toEqual({ id: 7 });
        expect(fakes.navigate).toHaveBeenCalledWith("/dashboard/7");
    });

    it("logs out and exposes the error when the backend token is stored without a user and autologin fails (#97)", async () => {
        const error = new Error("Request failed with status code 401");
        fakeAxios({ get: vi.fn().mockRejectedValue(error) });
        storeSessionToken("installation-backend-token");

        const { result } = renderAuth();
        await advance();

        expect(result.current.isAuthenticated).toBe(false);
        expect(result.current.autoLoginError).toBe(error);
        expect(storedSessionToken()).toBeNull();
    });

    it("runs autologin on reload when the stored token is not the configured backend token (#97)", async () => {
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        storeSessionToken("previous-backend-token");
        storeUser({ id: 7 });

        renderAuth();
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(axios.get).toHaveBeenCalledWith("/heartbeat", {
            headers: { Authorization: "Bearer installation-backend-token" },
        });
        expect(storedSessionToken()).toBe("installation-backend-token");
    });

    it("runs autologin again when the host app sets the user as not authenticated after a restored session (#97)", async () => {
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        storeSessionToken("installation-backend-token");
        storeUser({ id: 7 });
        const { result } = renderAuth();
        await advance();

        act(() => result.current.setIsAuthenticated(false));
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(result.current.isAuthenticated).toBe(true);
    });

    // Solo la sessione con backend token salta i timer di sessione; un session token li mantiene (#99).
    it("ends a credential login's expiring session with the session expired alert when autologin is configured (#99)", async () => {
        fakeAxios({ get: vi.fn().mockRejectedValue(new Error("Network Error")), post: loginResponse(300) });
        const { result } = renderAuth();
        await advance();

        await act(() => result.current.login(null, {}));
        await advance(299_999);
        expect(result.current.isAuthenticated).toBe(true);

        await advance(1);
        expect(result.current.isAuthenticated).toBe(false);
        expect(storedSessionToken()).toBeNull();
        expect(fakes.activeAlert).toHaveBeenCalledTimes(1);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("renews a credential login's infinite session through the heartbeat when autologin is configured (#99)", async () => {
        givenConfig({ autoLogin: true, backendToken: "installation-backend-token", infiniteSession: true, timeDeducted: 60_000 }); // Placeholder, non una credenziale. secret-check: allow
        const renewed = sessionTokenExpiringIn(1200);
        const get = vi.fn()
            .mockRejectedValueOnce(new Error("Network Error"))
            .mockResolvedValue({ headers: { token: renewed }, data: { id: 42 } });
        fakeAxios({ get, post: loginResponse(600) });
        const { result } = renderAuth();
        await advance();

        await act(() => result.current.login(null, {}));
        await advance(539_999);
        expect(get).toHaveBeenCalledTimes(1);

        await advance(1);
        expect(get).toHaveBeenCalledTimes(2);
        expect(get).toHaveBeenLastCalledWith("/heartbeat");
        expect(storedSessionToken()).toBe(renewed);
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("runs autologin again when a credential login made over an autologin session expires (#99)", async () => {
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }), post: loginResponse(300) });
        const { result } = renderAuth();
        await advance();
        expect(axios.get).toHaveBeenCalledTimes(1);

        await act(() => result.current.login(null, {}));
        await advance(300_000);

        expect(fakes.activeAlert).toHaveBeenCalledTimes(1);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
        expect(axios.get).toHaveBeenCalledTimes(2);
        expect(storedSessionToken()).toBe("installation-backend-token");
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("sends no heartbeat in an autologin session when the infinite session is configured (#99)", async () => {
        givenConfig({ autoLogin: true, backendToken: "installation-backend-token", infiniteSession: true, timeDeducted: 60_000 }); // Placeholder, non una credenziale. secret-check: allow
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        const { result } = renderAuth();
        await advance();

        await advance(24 * 60 * 60 * 1000);

        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(result.current.isAuthenticated).toBe(true);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("keeps an autologin session open with no session token expiry", async () => {
        fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        const { result } = renderAuth();
        await advance();

        await advance(24 * 60 * 60 * 1000);

        expect(result.current.isAuthenticated).toBe(true);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });
});

describe("AuthProvider - autologin retry (#212)", () => {
    withFakeClockAndQuietConsole();

    beforeEach(() => {
        givenConfig({ autoLogin: true, backendToken: "installation-backend-token" }); // Placeholder, non una credenziale. secret-check: allow
    });

    const failedAutologin = async (get) => {
        const axios = fakeAxios({ get });
        const rendered = renderAuth();
        await advance();
        return { axios, ...rendered };
    };

    it("sends one new autologin request and sends the user to their landing page when it succeeds", async () => {
        const { axios, result } = await failedAutologin(
            vi.fn().mockRejectedValueOnce(new Error("Network Error")).mockResolvedValue({ data: { id: 7 } })
        );
        expect(axios.get).toHaveBeenCalledTimes(1);

        act(() => result.current.retryAutoLogin());
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(2);
        expect(axios.get).toHaveBeenLastCalledWith("/heartbeat", {
            headers: { Authorization: "Bearer installation-backend-token" },
        });
        expect(result.current.isAuthenticated).toBe(true);
        expect(result.current.autoLoginError).toBeNull();
        expect(fakes.navigate).toHaveBeenCalledWith("/dashboard/7");
    });

    it("clears the autologin error while the retry runs", async () => {
        let answer;
        const { result } = await failedAutologin(
            vi.fn()
                .mockRejectedValueOnce(new Error("Network Error"))
                .mockReturnValue(new Promise((resolve) => { answer = resolve; }))
        );

        act(() => result.current.retryAutoLogin());
        await advance();

        expect(result.current.autoLoginError).toBeNull();
        answer({ data: { id: 7 } });
        await advance();
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("exposes the new error when the retry fails again", async () => {
        const second = new Error("Request failed with status code 503");
        const { axios, result } = await failedAutologin(
            vi.fn().mockRejectedValueOnce(new Error("Network Error")).mockRejectedValueOnce(second)
        );

        act(() => result.current.retryAutoLogin());
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(2);
        expect(result.current.autoLoginError).toBe(second);
        expect(result.current.isAuthenticated).toBe(false);
    });

    it("sends one request when the retry is called twice in a row", async () => {
        const { axios, result } = await failedAutologin(
            vi.fn().mockRejectedValueOnce(new Error("Network Error")).mockResolvedValue({ data: { id: 7 } })
        );

        act(() => {
            result.current.retryAutoLogin();
            result.current.retryAutoLogin();
        });
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(2);
    });

    it("sends no request while an autologin request is pending", async () => {
        let answer;
        const axios = fakeAxios({ get: vi.fn().mockReturnValue(new Promise((resolve) => { answer = resolve; })) });
        const { result } = renderAuth();
        await advance();
        expect(axios.get).toHaveBeenCalledTimes(1);

        act(() => result.current.retryAutoLogin());
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(1);
        answer({ data: { id: 7 } });
        await advance();
        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("sends no request when autologin is off", async () => {
        givenConfig({ autoLogin: false, backendToken: "installation-backend-token" }); // Placeholder, non una credenziale. secret-check: allow
        const axios = fakeAxios();
        const { result } = renderAuth();
        await advance();

        act(() => result.current.retryAutoLogin());
        await advance();

        expect(axios.get).not.toHaveBeenCalled();
        expect(result.current.isAuthenticated).toBe(false);
    });
});

describe("AuthProvider - credential login fallback (#213)", () => {
    withFakeClockAndQuietConsole();

    const BACKEND_TOKEN = "installation-backend-token"; // Placeholder, non una credenziale. secret-check: allow

    beforeEach(() => {
        localStorage.clear();
        givenConfig({ autoLogin: true, autoLoginCredentialFallback: true, backendToken: BACKEND_TOKEN });
    });

    const loginAfterFailedAutologin = async () => {
        const axios = fakeAxios({ post: loginResponse(3600, { id: 7 }), get: vi.fn().mockRejectedValue(new Error("Network Error")) });
        const rendered = renderAuth();
        await advance();
        await act(() => rendered.result.current.login(null, { email: "ada@example.it", password: "pw" })); // Credenziali di test finte. secret-check: allow
        return { axios, ...rendered };
    };

    it("marks a login with credentials as a credential login", async () => {
        const { result } = await loginAfterFailedAutologin();

        expect(result.current.isCredentialLogin).toBe(true);
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("does not run autologin on its own after a credential login ends", async () => {
        const { axios, result } = await loginAfterFailedAutologin();

        act(() => result.current.logout());
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(result.current.isAuthenticated).toBe(false);
        expect(result.current.isCredentialLogin).toBe(true);
    });

    it("runs autologin again and ends the credential login when the user retries autologin", async () => {
        const { axios, result } = await loginAfterFailedAutologin();
        act(() => result.current.logout());
        axios.get.mockResolvedValue({ data: { id: 7 } });

        act(() => result.current.retryAutoLogin());
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(2);
        expect(axios.get).toHaveBeenLastCalledWith("/heartbeat", { headers: { Authorization: `Bearer ${BACKEND_TOKEN}` } });
        expect(result.current.isCredentialLogin).toBe(false);
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("keeps an open credential login when the autologin retry is called", async () => {
        const { axios, result } = await loginAfterFailedAutologin();

        act(() => result.current.retryAutoLogin());
        await advance();

        expect(axios.get).toHaveBeenCalledTimes(1);
        expect(result.current.isCredentialLogin).toBe(true);
        expect(result.current.isAuthenticated).toBe(true);
    });

    it("restores a stored session token as a credential login, without autologin", async () => {
        storeSessionToken(sessionTokenExpiringIn(3600));
        storeUser({ id: 7 });
        const axios = fakeAxios();
        const { result } = renderAuth();
        await advance();

        expect(axios.get).not.toHaveBeenCalled();
        expect(result.current.isCredentialLogin).toBe(true);
        expect(result.current.isAuthenticated).toBe(true);
    });

    it.each([
        ["key absent", { autoLoginCredentialFallback: undefined }],
        ["autologin off", { autoLogin: false }],
    ])("never marks a credential login with the %s", async (_case, values) => {
        givenConfig({ ...fakes.config, ...values });
        storeSessionToken(sessionTokenExpiringIn(3600));
        fakeAxios({ post: loginResponse(), get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        const { result } = renderAuth();
        await advance();

        await act(() => result.current.login(null, {}));

        expect(result.current.isCredentialLogin).toBe(false);
    });
});

describe("AuthProvider - stored session changed in another tab (#441)", () => {
    withFakeClockAndQuietConsole();

    // Un'altra scheda dello stesso browser scrive nel localStorage condiviso; il browser lo segnala a
    // questa scheda con un evento storage. undefined = chiave rimossa.
    const changeInAnotherTab = (key, value) => act(() => {
        if (value === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(value));
        window.dispatchEvent(new StorageEvent("storage", { key, storageArea: localStorage }));
    });

    // L'altra scheda fa logout: toglie il session token e poi lo user, come sessionStore.clear().
    const logoutInAnotherTab = () => {
        changeInAnotherTab("accessToken");
        changeInAnotherTab("user");
    };

    it("ends this tab's session with no alert when another tab logs out", async () => {
        storeSessionToken(sessionTokenExpiringIn(3600));
        storeUser({ id: 7 });
        const { result } = renderAuth();
        expect(result.current.isAuthenticated).toBe(true);

        logoutInAnotherTab();
        await advance();

        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    // L'altra scheda fa login: salva lo user e poi il session token, come login().
    const loginInAnotherTab = (sessionToken, user) => {
        changeInAnotherTab("user", user);
        changeInAnotherTab("accessToken", sessionToken);
    };

    it.each([
        ["an expiring session", { infiniteSession: false }],
        ["an infinite session", { infiniteSession: true, timeDeducted: 60_000 }],
    ])("ignores a login made in another tab, with no timer of %s, until reload", async (_case, values) => {
        givenConfig(values);
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(600) }, data: { id: 9 } }) });
        const { result } = renderAuth();
        expect(result.current.isAuthenticated).toBe(false);
        const sessionToken = sessionTokenExpiringIn(600);

        loginInAnotherTab(sessionToken, { id: 9 });
        await advance(601_000);

        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.navigate).not.toHaveBeenCalled();
        expect(axios.get).not.toHaveBeenCalled();
        expect(fakes.activeAlert).not.toHaveBeenCalled();
        expect(storedSessionToken()).toBe(sessionToken);
    });

    it("adopts a session token renewed in another tab for the same user, and follows its expiry", async () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        storeUser({ id: 7 });
        const { result } = renderAuth();

        loginInAnotherTab(sessionTokenExpiringIn(1200), { id: 7 });
        await advance(601_000);

        expect(result.current.isAuthenticated).toBe(true);
        expect(fakes.activeAlert).not.toHaveBeenCalled();

        await advance(600_000);

        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("ends this tab's session with no alert, and keeps the new session stored, when another tab logs in as another user", async () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        storeUser({ id: 7 });
        const { result } = renderAuth();
        const otherUsersToken = sessionTokenExpiringIn(600);

        loginInAnotherTab(otherUsersToken, { id: 9 });
        await advance(601_000);

        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
        expect(storedSessionToken()).toBe(otherUsersToken);
        expect(JSON.parse(localStorage.getItem("user"))).toEqual({ id: 9 });
    });

    it("never renders the other user's data as signed in while it ends this tab's session", async () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        storeUser({ id: 7 });
        const renders = [];
        renderHook(() => {
            const { isAuthenticated } = useAuth();
            const { user } = useAuthStorage();
            renders.push({ isAuthenticated, userId: user?.id });
        }, { wrapper: AuthProvider });

        // Fuori da act, come in un browser: l'evento storage arriva dal browser, non da React.
        globalThis.IS_REACT_ACT_ENVIRONMENT = false;
        try {
            localStorage.setItem("user", JSON.stringify({ id: 9 }));
            window.dispatchEvent(new StorageEvent("storage", { key: "user", storageArea: localStorage }));
            await vi.advanceTimersByTimeAsync(0);
        } finally {
            globalThis.IS_REACT_ACT_ENVIRONMENT = true;
        }

        expect(renders.filter(({ isAuthenticated, userId }) => isAuthenticated && userId === 9)).toEqual([]);
        expect(renders.at(-1)).toEqual({ isAuthenticated: false, userId: 9 });
    });

    it("arms the session timers for its own login even when another tab stored the same session token first", async () => {
        const sessionToken = sessionTokenExpiringIn(600);
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: { token: sessionToken }, data: { id: 9 } }) });
        const { result } = renderAuth();
        loginInAnotherTab(sessionToken, { id: 9 });

        await act(() => result.current.login(null, {}));
        await advance(601_000);

        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    describe("on an autologin installation", () => {
        const BACKEND_TOKEN = "installation-backend-token"; // Placeholder, non una credenziale. secret-check: allow

        it("runs autologin again, as after a logout in this tab", async () => {
            givenConfig({ autoLogin: true, backendToken: BACKEND_TOKEN });
            storeSessionToken(BACKEND_TOKEN);
            storeUser({ id: 7 });
            const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
            const { result } = renderAuth();
            await advance();
            expect(axios.get).not.toHaveBeenCalled();

            logoutInAnotherTab();
            await advance();

            expect(axios.get).toHaveBeenCalledTimes(1);
            expect(axios.get).toHaveBeenCalledWith("/heartbeat", { headers: { Authorization: `Bearer ${BACKEND_TOKEN}` } });
            expect(result.current.isAuthenticated).toBe(true);
            expect(fakes.activeAlert).not.toHaveBeenCalled();
        });

        it("does not run autologin after a credential login ends in another tab", async () => {
            givenConfig({ autoLogin: true, autoLoginCredentialFallback: true, backendToken: BACKEND_TOKEN });
            storeSessionToken(sessionTokenExpiringIn(3600));
            storeUser({ id: 7 });
            const axios = fakeAxios();
            const { result } = renderAuth();
            await advance();
            expect(result.current.isCredentialLogin).toBe(true);

            logoutInAnotherTab();
            await advance();

            expect(axios.get).not.toHaveBeenCalled();
            expect(result.current.isAuthenticated).toBe(false);
        });
    });
});

describe("AuthProvider - no token in the console (#377)", () => {
    withFakeClockAndQuietConsole();

    // Tutto ciò che il provider scrive in console, serializzato in profondità.
    let consoleOutput;
    beforeEach(() => {
        consoleOutput = spyConsoleOutput();
    });

    const DEBUG_CONFIG = { tokenLog: true, isDebug: true };

    // Un errore axios come quello reale: porta la richiesta inviata (header Authorization e body).
    const axiosErrorFor = ({ authorization, data } = {}) => new AxiosError(
        "Request failed with status code 500",
        "ERR_BAD_RESPONSE",
        { headers: { Authorization: authorization }, data: JSON.stringify(data) },
        null,
        { status: 500, headers: {}, data: {} },
    );

    it("never prints the session token on login", async () => {
        givenConfig(DEBUG_CONFIG);
        const sessionToken = sessionTokenExpiringIn(3600);
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: { token: sessionToken }, data: { id: 42 } }) });
        const { result } = renderAuth();
        await advance();

        await act(() => result.current.login(null, {}));

        expect(storedSessionToken()).toBe(sessionToken);
        expect(consoleOutput()).not.toContain(sessionToken);
    });

    it.each([
        ["valid", () => sessionTokenExpiringIn(605)],
        ["expired", () => makeJwt({ exp: NOW_SECONDS - 1 })],
        ["expiry-less", () => makeJwt({ sub: "42" })],
        ["malformed", () => "not-a-jwt"],
    ])("never prints a %s session token stored before a reload", (_, buildToken) => {
        givenConfig({ ...DEBUG_CONFIG, infiniteSession: true, timeDeducted: 60_000 });
        const sessionToken = buildToken();
        storeSessionToken(sessionToken);

        renderAuth();

        expect(consoleOutput()).not.toContain(sessionToken);
    });

    it("never prints the session token the heartbeat issues", async () => {
        givenConfig({ ...DEBUG_CONFIG, infiniteSession: true, timeDeducted: 60_000, setCurrentDate: () => "now" });
        const firstToken = sessionTokenExpiringIn(600);
        storeSessionToken(firstToken);
        const renewed = sessionTokenExpiringIn(1200);
        fakeAxios({ get: vi.fn().mockResolvedValue({ headers: { token: renewed }, data: { id: 42 } }) });
        renderAuth();

        await advance(540_000);

        expect(storedSessionToken()).toBe(renewed);
        expect(consoleOutput()).not.toContain(firstToken);
        expect(consoleOutput()).not.toContain(renewed);
    });

    it("never prints the credentials of a failed login", async () => {
        givenConfig(DEBUG_CONFIG);
        const password = "user-password"; // Placeholder, non una credenziale. secret-check: allow
        fakeAxios({ post: vi.fn().mockRejectedValue(axiosErrorFor({ data: { auth: { password } } })) });
        const { result } = renderAuth();
        await advance();

        await act(() => result.current.login(null, { password }));

        expect(console.error).toHaveBeenCalled();
        expect(consoleOutput()).not.toContain(password);
    });

    it("never prints the session token of a failed heartbeat", async () => {
        givenConfig({ ...DEBUG_CONFIG, infiniteSession: true, timeDeducted: 60_000 });
        const sessionToken = sessionTokenExpiringIn(600);
        storeSessionToken(sessionToken);
        fakeAxios({ get: vi.fn().mockRejectedValue(axiosErrorFor({ authorization: `Bearer ${sessionToken}` })) });
        const { result } = renderAuth();

        await advance(540_000);

        expect(result.current.isAuthenticated).toBe(false);
        expect(console.error).toHaveBeenCalledWith(expect.any(String), "Request failed with status code 500", 500);
        expect(consoleOutput()).not.toContain(sessionToken);
    });

    it("never prints the backend token of a failed autologin", async () => {
        const backendToken = "installation-backend-token"; // Placeholder, non una credenziale. secret-check: allow
        givenConfig({ ...DEBUG_CONFIG, autoLogin: true, backendToken });
        fakeAxios({ get: vi.fn().mockRejectedValue(axiosErrorFor({ authorization: `Bearer ${backendToken}` })) });

        const { result } = renderAuth();
        await advance();

        expect(result.current.autoLoginError).toBeInstanceOf(AxiosError);
        expect(consoleOutput()).not.toContain(backendToken);
    });

    it("never prints the backend token on autologin", async () => {
        const backendToken = "installation-backend-token"; // Placeholder, non una credenziale. secret-check: allow
        givenConfig({ ...DEBUG_CONFIG, autoLogin: true, backendToken });
        const axios = fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });

        const { result } = renderAuth();
        await advance();

        expect(axios.get).toHaveBeenCalled();
        expect(result.current.isAuthenticated).toBe(true);
        expect(consoleOutput()).not.toContain(backendToken);
    });
});

describe("AuthProvider - tokenLog deprecation (#377)", () => {
    withFakeClockAndQuietConsole();

    const DEPRECATION = expect.stringMatching(/tokenLog.*deprecat.*1\.0\.0/);

    // Il warning esce una volta per caricamento pagina: ogni test carica un modulo nuovo,
    // come farebbe una pagina appena aperta.
    const loadFreshProvider = async () => {
        vi.resetModules();
        const { AuthProvider: FreshProvider } = await import("./AuthContext");
        const { useAuth: freshUseAuth } = await import("./useAuth.js");
        return () => renderHook(() => freshUseAuth(), { wrapper: FreshProvider });
    };

    const deprecationWarnings = () => console.warn.mock.calls.filter(([first]) => /tokenLog/.test(first));

    it("warns exactly once per page load when tokenLog is on, however many times the provider renders or mounts", async () => {
        givenConfig({ tokenLog: true });
        const render = await loadFreshProvider();

        const first = render();
        first.rerender();
        first.unmount();
        render();

        expect(deprecationWarnings()).toEqual([[DEPRECATION]]);
    });

    it.each([
        ["false", { tokenLog: false }],
        ["absent", { tokenLog: undefined }],
    ])("does not warn when tokenLog is %s", async (_, values) => {
        givenConfig(values);
        const render = await loadFreshProvider();

        render();

        expect(deprecationWarnings()).toEqual([]);
    });
});
