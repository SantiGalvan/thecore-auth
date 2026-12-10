import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";
import { fetchAxiosConfig } from "../../api/axiosInstance.js";

// The session expired alert text from code (getSessionExpiredMessage prop),
// exercised through AuthProvider with real JWTs and fake timers.

vi.mock("react-router-dom", () => ({
    useNavigate: () => vi.fn(),
}));

const { config } = vi.hoisted(() => ({ config: { current: {} } }));

const BASE_CONFIG = {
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

vi.mock("../config/ConfigContext.jsx", () => ({
    useConfig: () => config.current,
}));

vi.mock("../../api/axiosInstance.js", () => ({
    fetchAxiosConfig: vi.fn(),
}));

vi.mock("../loading/LoadingContext.jsx", () => ({
    useLoading: () => ({ setIsLoading: vi.fn(), showLoadingFor: vi.fn() }),
}));

const { activeAlert } = vi.hoisted(() => ({ activeAlert: vi.fn() }));

vi.mock("../alert/AlertContext.jsx", () => ({
    useAlert: () => ({ setShowAlert: vi.fn(), activeAlert }),
}));

const base64Url = (value) =>
    btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

// A session token expiring `seconds` from now.
const tokenExpiringIn = (seconds) =>
    `${base64Url({ alg: "HS256", typ: "JWT" })}.${base64Url({ sub: "42", exp: Math.floor(Date.now() / 1000) + seconds })}.signature`;

const MINUTE = 60 * 1000;

const renderAuth = (props) => {
    const wrapper = ({ children }) => <AuthProvider {...props}>{children}</AuthProvider>;
    return renderHook(() => useAuth(), { wrapper });
};

const letSessionExpire = () => act(async () => vi.advanceTimersByTime(2 * MINUTE));

describe("AuthProvider - session expired alert text from code", () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
        activeAlert.mockClear();
        fetchAxiosConfig.mockReset();
        config.current = BASE_CONFIG;
        localStorage.clear();
        localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(60)));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("shows the text the prop returns when an expiring session ends", async () => {
        const auth = renderAuth({ getSessionExpiredMessage: () => "Sessione scaduta: accedi di nuovo." });

        await letSessionExpire();

        expect(auth.result.current.isAuthenticated).toBe(false);
        expect(activeAlert).toHaveBeenCalledTimes(1);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta: accedi di nuovo.");
    });

    it.each([null, "", false])("shows no alert when the prop returns %j, and still logs out", async (silent) => {
        const auth = renderAuth({ getSessionExpiredMessage: () => silent });

        await letSessionExpire();

        expect(auth.result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(activeAlert).not.toHaveBeenCalled();
    });

    it.each([
        ["the prop returns undefined", { getSessionExpiredMessage: () => undefined }],
        ["the prop is not passed", {}],
    ])("shows the default text when %s", async (_, props) => {
        const auth = renderAuth(props);

        await letSessionExpire();

        expect(auth.result.current.isAuthenticated).toBe(false);
        expect(activeAlert).toHaveBeenCalledTimes(1);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
    });

    it("shows the text of the prop passed at alert time, not when the session started", async () => {
        let getSessionExpiredMessage = () => "Sessione scaduta";
        const wrapper = ({ children }) => (
            <AuthProvider getSessionExpiredMessage={getSessionExpiredMessage}>{children}</AuthProvider>
        );
        const { result, rerender } = renderHook(() => useAuth(), { wrapper });

        getSessionExpiredMessage = () => "Session expired: log in again.";
        rerender();
        await letSessionExpire();

        expect(result.current.isAuthenticated).toBe(false);
        expect(activeAlert).toHaveBeenCalledTimes(1);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Session expired: log in again.");
    });

    // The other ways a session ends with the session expired alert (#263): the prop decides
    // their text too.
    const endings = [
        {
            name: "a stored session token has already expired",
            arrange: () => {
                localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(-1)));
            },
            // The check runs on the first render: nothing to wait for.
            endSession: async () => {},
        },
        {
            name: "a stored session token of an infinite session has already expired",
            arrange: () => {
                config.current = { ...BASE_CONFIG, infiniteSession: true };
                localStorage.setItem("accessToken", JSON.stringify(tokenExpiringIn(-1)));
            },
            endSession: async () => {},
        },
        {
            name: "the heartbeat of an infinite session returns no session token",
            arrange: () => {
                config.current = { ...BASE_CONFIG, infiniteSession: true, timeDeducted: 10_000 };
                fetchAxiosConfig.mockResolvedValue({ get: vi.fn().mockResolvedValue({ headers: {}, data: {} }) });
            },
            // One heartbeat period: 60 s of lifetime minus the 10 s renewal lead time.
            endSession: () => act(async () => vi.advanceTimersByTime(50_000)),
        },
    ];

    describe.each(endings)("when $name", ({ arrange, endSession }) => {
        it("shows the text the prop returns", async () => {
            arrange();
            const auth = renderAuth({ getSessionExpiredMessage: () => "Sessione scaduta: accedi di nuovo." });

            await endSession();

            expect(auth.result.current.isAuthenticated).toBe(false);
            expect(activeAlert).toHaveBeenCalledTimes(1);
            expect(activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta: accedi di nuovo.");
        });

        it.each([null, "", false])("shows no alert when the prop returns %j, and still logs out", async (silent) => {
            arrange();
            const auth = renderAuth({ getSessionExpiredMessage: () => silent });

            await endSession();

            expect(auth.result.current.isAuthenticated).toBe(false);
            expect(localStorage.getItem("accessToken")).toBeNull();
            expect(activeAlert).not.toHaveBeenCalled();
        });

        it.each([
            ["the prop returns undefined", { getSessionExpiredMessage: () => undefined }],
            ["the prop is not passed", {}],
        ])("shows the default text when %s", async (_, props) => {
            arrange();
            const auth = renderAuth(props);

            await endSession();

            expect(auth.result.current.isAuthenticated).toBe(false);
            expect(activeAlert).toHaveBeenCalledTimes(1);
            expect(activeAlert).toHaveBeenCalledWith("danger", "Sessione scaduta");
        });
    });
});
