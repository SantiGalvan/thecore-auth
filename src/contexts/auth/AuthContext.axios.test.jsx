import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { AxiosError } from "axios";
import { AuthProvider } from "./AuthContext";
import { useAuth } from "./useAuth.js";

// A differenza di AuthContext.test.jsx, questo file usa il vero modulo axios, così
// le callback che AuthProvider passa tramite createAxiosInstances vengono esercitate.

vi.mock("react-router-dom", () => ({
    useNavigate: () => vi.fn(),
}));

// L'effective config porta baseUri e axiosErrors: AuthProvider lo passa a ogni istanza (ADR 0014).
vi.mock("../config/useConfig.js", () => ({
    useConfig: () => ({
        baseUri: "https://api.example.test",
        axiosErrors: { unauthorized: "Session expired", notFound: "Not found", defaultMessage: "Error" },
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
    }),
}));

vi.mock("../loading/useLoading.js", () => ({
    useLoading: () => ({ setIsLoading: vi.fn(), showLoadingFor: vi.fn() }),
}));

const { activeAlert } = vi.hoisted(() => ({ activeAlert: vi.fn() }));

vi.mock("../alert/useAlert.js", () => ({
    useAlert: () => ({ setShowAlert: vi.fn(), activeAlert }),
}));

vi.mock("jwt-decode", () => ({
    jwtDecode: () => ({ exp: Math.floor(Date.now() / 1000) + 3600 }),
}));

const respondUnauthorized = (config) =>
    Promise.reject(
        new AxiosError("Request failed", "ERR_BAD_REQUEST", config, null, {
            status: 401,
            data: {},
            headers: {},
            config,
        })
    );

const renderAuth = () => renderHook(() => useAuth(), { wrapper: AuthProvider });

describe("AuthProvider - createAxiosInstances after a remount", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("accessToken", JSON.stringify("valid-token"));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("logs out the mounted provider when a request gets a 401", async () => {
        const firstMount = renderAuth();
        await act(() => firstMount.result.current.createAxiosInstances());
        firstMount.unmount();

        const secondMount = renderAuth();
        expect(secondMount.result.current.isAuthenticated).toBe(true);

        const axios = await act(() => secondMount.result.current.createAxiosInstances());
        await act(async () => {
            await axios.get("/reservations", { adapter: respondUnauthorized }).catch(() => {});
        });

        expect(secondMount.result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
    });
});

describe("AuthProvider - getAxiosErrorMessage", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("accessToken", JSON.stringify("valid-token"));
        activeAlert.mockClear();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("shows the text of the prop passed at alert time, not when the instance was made", async () => {
        let getAxiosErrorMessage = () => "Sessione scaduta";
        const wrapper = ({ children }) => (
            <AuthProvider getAxiosErrorMessage={getAxiosErrorMessage}>{children}</AuthProvider>
        );
        const { result, rerender } = renderHook(() => useAuth(), { wrapper });
        const axios = await act(() => result.current.createAxiosInstances());

        getAxiosErrorMessage = (status) => `Session expired (${status})`;
        rerender();
        await act(async () => {
            await axios.get("/reservations", { adapter: respondUnauthorized }).catch(() => {});
        });

        expect(activeAlert).toHaveBeenCalledTimes(1);
        expect(activeAlert).toHaveBeenCalledWith("danger", "Session expired (401)");
        expect(result.current.isAuthenticated).toBe(false);
    });

    it("shows the axiosErrors text of the config when the prop is not passed", async () => {
        const { result } = renderAuth();
        const axios = await act(() => result.current.createAxiosInstances());

        await act(async () => {
            await axios.get("/reservations", { adapter: respondUnauthorized }).catch(() => {});
        });

        expect(activeAlert).toHaveBeenCalledWith("danger", "Session expired");
    });

    it.each([null, ""])("shows no alert when the prop returns %j, and still logs out on a 401", async (silent) => {
        const wrapper = ({ children }) => (
            <AuthProvider getAxiosErrorMessage={() => silent}>{children}</AuthProvider>
        );
        const { result } = renderHook(() => useAuth(), { wrapper });
        const axios = await act(() => result.current.createAxiosInstances());

        await act(async () => {
            await expect(axios.get("/reservations", { adapter: respondUnauthorized })).rejects.toBeInstanceOf(AxiosError);
        });

        expect(activeAlert).not.toHaveBeenCalled();
        expect(result.current.isAuthenticated).toBe(false);
        expect(localStorage.getItem("accessToken")).toBeNull();
    });

    it("shows the axiosErrors text of the config when the prop returns undefined", async () => {
        const wrapper = ({ children }) => (
            <AuthProvider getAxiosErrorMessage={() => undefined}>{children}</AuthProvider>
        );
        const { result } = renderHook(() => useAuth(), { wrapper });
        const axios = await act(() => result.current.createAxiosInstances());

        await act(async () => {
            await axios.get("/reservations", { adapter: respondUnauthorized }).catch(() => {});
        });

        expect(activeAlert).toHaveBeenCalledWith("danger", "Session expired");
    });
});

describe("AuthProvider - 401 with an onUnauthorized that keeps the user in", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("accessToken", JSON.stringify("valid-token"));
        activeAlert.mockClear();
        vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it("stops the expiring session timer of the rejected session token (#440)", async () => {
        // L'onUnauthorized della host app non fa il logout: isAuthenticated resta alla host app, ma il
        // timer della sessione con scadenza non deve più girare su una credenziale rifiutata.
        const { result } = renderAuth();
        const axios = await act(() => result.current.createAxiosInstances(() => {}));
        await act(async () => {
            await axios.get("/reservations", { adapter: respondUnauthorized }).catch(() => {});
        });
        activeAlert.mockClear();

        await act(() => vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000));

        expect(activeAlert).not.toHaveBeenCalled();
        expect(result.current.isAuthenticated).toBe(true);
    });
});
