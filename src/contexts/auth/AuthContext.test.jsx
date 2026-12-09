import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";
import { fetchAxiosConfig } from "../../api/axiosInstance.js";
import jwt_decode from "jwt-decode";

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
    };
    return { config: { ...defaultConfig }, defaultConfig };
});

vi.mock("../config/ConfigContext.jsx", () => ({
    useConfig: () => config,
}));

vi.mock("../loading/LoadingContext.jsx", () => ({
    useLoading: () => ({ setIsLoading: vi.fn(), showLoadingFor: vi.fn() }),
}));

const { activeAlert } = vi.hoisted(() => ({ activeAlert: vi.fn() }));

vi.mock("../alert/AlertContext.jsx", () => ({
    useAlert: () => ({ setShowAlert: vi.fn(), activeAlert }),
}));

vi.mock("../../api/axiosInstance.js", () => ({
    fetchAxiosConfig: vi.fn(),
}));

vi.mock("jwt-decode", () => ({
    default: vi.fn(),
}));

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

describe("AuthProvider - expiring session timer (#230)", () => {
    // A fake session token: jwt_decode reads its expiry (epoch seconds) from the string itself.
    const sessionTokenExpiringIn = (seconds) => `session-token-exp-${Math.floor(Date.now() / 1000) + seconds}`;
    const storeSessionToken = (token) => localStorage.setItem("accessToken", JSON.stringify(token));

    // React and act arm their own timers too, with native bound callbacks: they are left out,
    // so only the provider's own timers are checked.
    const isNativeCallback = (callback) => /\[native code\]/.test(String(callback));
    const expectOnlySessionTimersOf = (setTimeoutSpy, lifetime) => {
        const delays = setTimeoutSpy.mock.calls
            .filter(([callback]) => !isNativeCallback(callback))
            .map(([, delay]) => delay);
        expect(new Set(delays)).toEqual(new Set([lifetime]));
    };

    beforeEach(() => {
        localStorage.clear();
        activeAlert.mockClear();
        Object.assign(config, defaultConfig);
        // Pin the clock on a whole second, so a token's lifetime is exact between building and decoding it.
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2026-12-09T09:00:00.000Z"));
        jwt_decode.mockImplementation((token) => {
            const match = /^session-token-exp-(\d+)$/.exec(token);
            if (!match) throw new Error(`unexpected token passed to jwt_decode: ${token}`);
            return { exp: Number(match[1]) };
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("arms the expiring-session timer only with the stored session token's lifetime on page load", () => {
        storeSessionToken(sessionTokenExpiringIn(300));
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");

        renderHook(() => useAuth(), { wrapper: AuthProvider });

        expectOnlySessionTimersOf(setTimeoutSpy, 300_000);
    });

    it("arms the expiring-session timer only with the session token's lifetime after a login", async () => {
        fetchAxiosConfig.mockResolvedValue({
            post: vi.fn().mockResolvedValue({
                headers: { token: sessionTokenExpiringIn(300) },
                data: { id: 42, name: "Mario" },
            }),
            get: vi.fn(),
        });
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");

        await act(() => result.current.login(null, { username: "mario", password: "secret" }));

        expectOnlySessionTimersOf(setTimeoutSpy, 300_000);
    });

    it("re-arms the expiring-session timer only with the renewed session token's lifetime", async () => {
        storeSessionToken(sessionTokenExpiringIn(300));
        fetchAxiosConfig.mockResolvedValue({
            post: vi.fn(),
            get: vi.fn().mockResolvedValue({ headers: { token: sessionTokenExpiringIn(600) } }),
        });
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
        const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");

        await act(() => result.current.fetchHeartbeat());

        expectOnlySessionTimersOf(setTimeoutSpy, 600_000);
    });

    it("keeps the session open until the stored session token expires, then ends it with an alert", () => {
        vi.useFakeTimers();
        storeSessionToken(sessionTokenExpiringIn(300));
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        act(() => vi.advanceTimersByTime(299_999));

        expect(result.current.isAuthenticated).toBe(true);
        expect(activeAlert).not.toHaveBeenCalled();

        act(() => vi.advanceTimersByTime(1));

        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("getTokenExpiry returns the time to renewal: the remaining lifetime minus the renewal lead time", () => {
        Object.assign(config, { timeDeducted: 60_000 });
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        expect(result.current.getTokenExpiry(sessionTokenExpiringIn(600))).toBe(540_000);
    });

    it("getTokenExpiry returns nothing and ends the session with an alert for an expired session token", () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        let expiry;
        act(() => { expiry = result.current.getTokenExpiry(sessionTokenExpiringIn(-1)); });

        expect(expiry).toBeUndefined();
        expect(result.current.isAuthenticated).toBe(false);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Token non valido");
    });

    it("getTokenExpiry returns nothing and keeps the session when there is no session token at all", () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
        act(() => result.current.logout());
        activeAlert.mockClear();

        expect(result.current.getTokenExpiry()).toBeUndefined();
        expect(activeAlert).not.toHaveBeenCalled();
    });

    it("getTokenExpiry returns nothing and ends the session with an alert for an invalid session token", () => {
        storeSessionToken(sessionTokenExpiringIn(600));
        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        let expiry;
        act(() => { expiry = result.current.getTokenExpiry("not-a-jwt"); });

        expect(expiry).toBeUndefined();
        expect(result.current.isAuthenticated).toBe(false);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Token non valido");
    });
});
