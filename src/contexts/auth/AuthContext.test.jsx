import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";
import { fetchAxiosConfig } from "../../api/axiosInstance.js";
import jwt_decode from "jwt-decode";

// Shared fakes of the collaborators (seam S3), so a test can read what the provider asked of them.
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

vi.mock("../config/ConfigContext.jsx", () => ({
    useConfig: () => fakes.config,
}));

vi.mock("../loading/LoadingContext.jsx", () => ({
    useLoading: () => ({ setIsLoading: fakes.setIsLoading, showLoadingFor: fakes.showLoadingFor }),
}));

vi.mock("../alert/AlertContext.jsx", () => ({
    useAlert: () => ({ setShowAlert: fakes.setShowAlert, activeAlert: fakes.activeAlert }),
}));

vi.mock("../../api/axiosInstance.js", () => ({
    fetchAxiosConfig: vi.fn(),
}));

vi.mock("jwt-decode", () => ({
    default: vi.fn(),
}));

const { default: realJwtDecode } = await vi.importActual("jwt-decode");

// Fixed clock, on a whole second so token lifetimes come out exact.
const NOW = 1_700_000_000_000;
const NOW_SECONDS = NOW / 1000;

const base64Url = (value) => btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

// An unsigned JWT: the package only decodes it, it never checks the signature.
const makeJwt = (payload) => `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url(payload)}.signature`;

// A session token that expires `seconds` after the current (fake) time.
const sessionTokenExpiringIn = (seconds) => makeJwt({ exp: Math.floor(Date.now() / 1000) + seconds });

const storeSessionToken = (token) => localStorage.setItem("accessToken", JSON.stringify(token));
const storedSessionToken = () => JSON.parse(localStorage.getItem("accessToken"));

// The axios instance fetchAxiosConfig hands out (seam S2).
const fakeAxios = ({ post = vi.fn(), get = vi.fn() } = {}) => {
    const instance = { post, get };
    fetchAxiosConfig.mockResolvedValue(instance);
    return instance;
};

const renderAuth = () => renderHook(() => useAuth(), { wrapper: AuthProvider });

// Lets pending promises settle and runs the timers due by then.
const advance = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

const useConfigValues = (values) => {
    fakes.config = { ...BASE_CONFIG, ...values };
};

beforeEach(() => {
    localStorage.clear();
    useConfigValues({});
    Object.values(fakes).forEach((fake) => typeof fake === "function" && fake.mockClear());
    fetchAxiosConfig.mockReset();
    jwt_decode.mockReset();
    jwt_decode.mockImplementation(realJwtDecode);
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
        jwt_decode.mockImplementation((token) => {
            if (token === "fresh-token") {
                return { exp: Math.floor(Date.now() / 1000) + 3600 };
            }
            throw new Error(`unexpected token passed to jwt_decode: ${token}`);
        });

        fetchAxiosConfig.mockResolvedValue({
            post: vi.fn().mockResolvedValue({
                headers: { token: "fresh-token" },
                data: { id: 42, name: "Mario" },
            }),
            get: vi.fn(),
        });

        // AuthProvider mounts here, while `document.readyState` is still
        // "loading" (simulating the slow hard-reload window before the
        // native `load` event fires) — this registers the listener instead
        // of running the check synchronously.
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        await act(async () => {
            await result.current.login(null, { username: "mario", password: "secret" });
        });

        expect(result.current.isAuthenticated).toBe(true);
        expect(JSON.parse(localStorage.getItem("accessToken"))).toBe("fresh-token");

        // The deferred native `load` event finally fires, AFTER the login
        // already completed successfully.
        act(() => {
            window.dispatchEvent(new Event("load"));
        });

        expect(result.current.isAuthenticated).toBe(true);
        expect(JSON.parse(localStorage.getItem("accessToken"))).toBe("fresh-token");
    });

    it("still logs out via the load listener when the token becomes invalid before the deferred load event fires", () => {
        localStorage.setItem("accessToken", JSON.stringify("token-that-will-expire"));

        let tokenIsValid = true;
        jwt_decode.mockImplementation(() => {
            const currentTime = Math.floor(Date.now() / 1000);
            return { exp: tokenIsValid ? currentTime + 3600 : currentTime - 1 };
        });

        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        // Valid at mount time -> the mount-time check must NOT log out.
        expect(result.current.isAuthenticated).toBe(true);

        // Token expires while the (slow) hard reload is still fetching assets.
        tokenIsValid = false;

        act(() => {
            window.dispatchEvent(new Event("load"));
        });

        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
    });
});

describe("AuthProvider - login with credentials", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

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
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(3600) }, data: { id: 42 } }) });
        const { result } = renderAuth();
        const submitEvent = { preventDefault: vi.fn() };

        await act(() => result.current.login(submitEvent, { email: "mario@example.test", password: "secret" }));

        expect(submitEvent.preventDefault).toHaveBeenCalled();
    });

    it("hides the current alert and shows the loader until the login ends", async () => {
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(3600) }, data: { id: 42 } }) });
        const { result } = renderAuth();

        await act(() => result.current.login(null, {}));

        expect(fakes.setShowAlert).toHaveBeenCalledWith(false);
        expect(fakes.setIsLoading.mock.calls).toEqual([[true], [false]]);
    });

    it("leaves the loader on after the login when stopLoaderOnFinish is off", async () => {
        useConfigValues({ stopLoaderOnFinish: false });
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(3600) }, data: { id: 42 } }) });
        const { result } = renderAuth();

        await act(() => result.current.login(null, {}));

        expect(fakes.setIsLoading.mock.calls).toEqual([[true]]);
    });

    it("shows the loader for the custom login timeout when one is configured", async () => {
        useConfigValues({ useCustomLoginTimeout: true, customLoginTimeout: 2000 });
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(3600) }, data: { id: 42 } }) });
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

    it("gives the axios instance the alert and a 401 handler that logs the user out", async () => {
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(3600) }, data: { id: 42 } }) });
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
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("ends the session and forgets the session token and the user", async () => {
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(3600) }, data: { id: 42 } }) });
        const { result } = renderAuth();
        await act(() => result.current.login(null, {}));

        act(() => result.current.logout());

        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(localStorage.getItem("user")).toBeNull();
    });
});

describe("useAuth", () => {
    it("throws outside an AuthProvider", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(() => renderHook(() => useAuth())).toThrow("Non sei dentro al Auth Provider");

        vi.restoreAllMocks();
    });
});

describe("AuthProvider - session token check on page reload", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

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
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Token non valido");
    });
});

describe("AuthProvider - session token expiry", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("tells the host app how long until the session token must be renewed", () => {
        useConfigValues({ timeDeducted: 60_000 });
        const { result } = renderAuth();

        expect(result.current.getTokenExpiry(sessionTokenExpiringIn(600))).toBe(540_000);
    });

    it("logs how long the session token is still valid when tokenLog is on", () => {
        useConfigValues({ tokenLog: true });
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        storeSessionToken(sessionTokenExpiringIn(605));

        renderAuth();

        expect(log).toHaveBeenCalledWith("[Auth]: Token valido per ancora: 10 minuti e 5 secondi");
    });

    it("checks the validity of a session token for the host app", () => {
        const { result } = renderAuth();

        expect(result.current.checkTokenValidity(sessionTokenExpiringIn(600))).toBe(true);
        expect(result.current.checkTokenValidity(makeJwt({ exp: NOW_SECONDS - 1 }))).toBe(false);
        expect(result.current.checkTokenValidity(makeJwt({ sub: "42" }))).toBe(false);
        expect(result.current.checkTokenValidity("not-a-jwt")).toBe(false);
        expect(result.current.checkTokenValidity(null)).toBe(false);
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
        fakeAxios({ post: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(300) }, data: { id: 42 } }) });
        const { result } = renderAuth();
        await act(() => result.current.login(null, {}));

        await advance(299_999);
        expect(result.current.isAuthenticated).toBe(true);

        await advance(1);
        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("ignores the renewal lead time in an expiring session", async () => {
        useConfigValues({ timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderAuth();

        await advance(599_999);

        expect(result.current.isAuthenticated).toBe(true);
    });
});

describe("AuthProvider - infinite session", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    // A heartbeat that answers each call with a new session token valid for another `seconds`.
    const renewingHeartbeat = (seconds, issuedTokens = []) =>
        vi.fn().mockImplementation(async () => {
            const token = makeJwt({ exp: Math.floor(Date.now() / 1000) + seconds, renewal: issuedTokens.length + 1 });
            issuedTokens.push(token);
            return { headers: { token }, data: { id: 42 } };
        });

    it("renews the session token through the heartbeat one renewal lead time before it expires", async () => {
        useConfigValues({ infiniteSession: true, timeDeducted: 60_000 });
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
        useConfigValues({ infiniteSession: true, timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const axios = fakeAxios({ get: renewingHeartbeat(600) });
        const { result } = renderAuth();

        await advance(540_000 * 3);

        expect(axios.get).toHaveBeenCalledTimes(3);
        expect(result.current.isAuthenticated).toBe(true);
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("calls the heartbeat at the fixed interval when timerInfiniteSession is set", async () => {
        useConfigValues({ infiniteSession: true, timeDeducted: 60_000, timerInfiniteSession: 30_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const axios = fakeAxios({ get: renewingHeartbeat(600) });
        renderAuth();

        await advance(29_999);
        expect(axios.get).not.toHaveBeenCalled();

        await advance(1);
        expect(axios.get).toHaveBeenCalledTimes(1);
    });

    it("logs the user out and stops the heartbeat when the heartbeat fails", async () => {
        useConfigValues({ infiniteSession: true, timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const axios = fakeAxios({ get: vi.fn().mockRejectedValue(new Error("Network Error")) });
        const { result } = renderAuth();

        await advance(540_000);
        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();

        await advance(540_000 * 2);
        expect(axios.get).toHaveBeenCalledTimes(1);
    });
});

describe("AuthProvider - autologin", () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: NOW });
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(console, "warn").mockImplementation(() => {});
        useConfigValues({ autoLogin: true, backendToken: "installation-backend-token" }); // Placeholder, not a credential. secret-check: allow
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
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

    it.fails("sends one autologin request when the provider mounts (#96)", async () => {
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

    // Current behavior, intent unclear: #97
    it("stores the backend token as the session token after autologin", async () => {
        fakeAxios({ get: vi.fn().mockResolvedValue({ data: { id: 7 } }) });
        const { result } = renderAuth();

        await advance();

        expect(storedSessionToken()).toBe("installation-backend-token");
        act(() => result.current.getTokenExpiry());
        expect(result.current.isAuthenticated).toBe(false);
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Token non valido");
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
