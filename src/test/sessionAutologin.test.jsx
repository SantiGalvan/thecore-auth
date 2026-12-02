import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeAdapter, httpError, respond, stubFetch } from "./network.js";

vi.mock("axios", async (importOriginal) =>
    (await import("./network.js")).mockAxiosModule(importOriginal));

const CONFIG = {
    baseUri: "https://backend.test/api/v2/",
    authenticatedEndpoint: "authenticate",
    usersEndpoint: "users/",
    heartbeatEndpoint: "info/heartbeat",
    firstPrivatePath: "/dashboard/",
    axiosErrors: { unauthorized: "Autenticazione negata", notFound: "Risorsa non trovata", defaultMessage: "Errore generico" },
    alertTimeout: 10000,
    autoLogin: false,
    backendToken: "",
    infiniteSession: false,
    timeDeducted: 60000,
    timerInfiniteSession: "",
    stopLoaderOnFinish: true,
    clearLoginFormOnError: true,
    sileoToastEnabled: false,
    isDevelopment: false,
};

const MINUTE = 60 * 1000;
const SESSION_LENGTH = 60 * MINUTE;

const USER = { id: 7, email: "ada@example.it", admin: false };
const CREDENTIALS = { email: "ada@example.it", password: "correct-horse" }; // Fake test credentials. secret-check: allow
const BACKEND_TOKEN = "fake-backend-token"; // Fake test credential. secret-check: allow
const LANDING_PAGE = `/dashboard/${USER.id}`;
const LANDING_PAGE_HEADING = `Email: ${USER.email}`;

const base64Url = (value) => btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

// An unsigned session token valid for SESSION_LENGTH from now (fake clock): the package only decodes it.
const sessionToken = (validFor = SESSION_LENGTH) =>
    `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url({ exp: Math.floor((Date.now() + validFor) / 1000) })}.signature`;

// A session left in storage by an earlier visit, as the login stores it.
const storeSession = (token) => {
    localStorage.setItem("accessToken", JSON.stringify(token));
    localStorage.setItem("user", JSON.stringify(USER));
};

const isLogin = (config) => config.method === "post" && config.url === CONFIG.authenticatedEndpoint;
const isHeartbeat = (config) => config.method === "get" && config.url === CONFIG.heartbeatEndpoint;
const heartbeatCalls = () => fakeAdapter.mock.calls.filter(([config]) => isHeartbeat(config));

// The backend: CREDENTIALS log in with a fresh session token in the `token` header; the heartbeat
// answers with `heartbeat(config)`, by default the user and a fresh session token.
const backendWithLoginAndHeartbeat = ({ heartbeat = (config) => ({ ...respond(config, USER), headers: { token: sessionToken() } }) } = {}) => {
    fakeAdapter.mockImplementation(async (config) => {
        if (isLogin(config)) {
            const { auth } = JSON.parse(config.data);
            if (auth.email === CREDENTIALS.email && auth.password === CREDENTIALS.password) {
                return { ...respond(config, USER), headers: { token: sessionToken() } };
            }
            throw httpError(config, 401, { error: "Invalid credentials" });
        }
        if (isHeartbeat(config)) return heartbeat(config);
        throw new Error(`Unexpected request in test: ${config.method} ${config.url}`);
    });
};

// Moves the fake clock forward, running the timers due in that span.
const advanceTime = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

const alertMessages = () => screen.queryAllByRole("alert").map((alert) => alert.textContent);

// Waits until the alert on screen shows `message` (DefaultLayout renders it more than once, #101).
const expectAlert = (message) => waitFor(() => {
    const messages = alertMessages();
    expect(messages.length).toBeGreaterThan(0);
    expect(messages.every((shown) => shown === message)).toBe(true);
});

const expectLandingPage = async () =>
    expect(await screen.findByRole("heading", { name: LANDING_PAGE_HEADING })).toBeVisible();

const expectLoginPage = async () => {
    expect(await screen.findByRole("button", { name: "Accedi" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: LANDING_PAGE_HEADING })).not.toBeInTheDocument();
};

const logInToLandingPage = async (user) => {
    await user.type(await screen.findByLabelText("Email"), CREDENTIALS.email);
    await user.type(screen.getByLabelText("Password"), CREDENTIALS.password);
    await user.click(screen.getByRole("button", { name: "Accedi" }));
    await expectLandingPage();
};

describe("sessions and autologin with the real provider tree", () => {
    // Re-imported per test: fetchAxiosConfig caches its instance, with the alert of the tree that
    // created it, in module state (see "Isolation traps" in docs/agents/testing.md).
    let renderAppTree;
    let user;

    const renderWith = (config, options) => {
        stubFetch({ config: { ...CONFIG, ...config } });
        return renderAppTree(options);
    };

    beforeEach(async () => {
        // Only the clock the session timers read is faked; it still runs in real time, so
        // Testing Library's polling and user-event delays keep working between jumps.
        vi.useFakeTimers({
            shouldAdvanceTime: true,
            toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
        });
        vi.resetModules();
        ({ renderAppTree } = await import("./renderAppTree.jsx"));
        localStorage.clear();
        sessionStorage.clear();
        fakeAdapter.mockReset();
        user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe("expiring session", () => {
        it("logs the user out with a session expired alert when the session token expires", async () => {
            backendWithLoginAndHeartbeat();
            renderWith({ infiniteSession: false });
            await logInToLandingPage(user);

            // Bug #104 (recorded by it.fails in AuthContext.test.jsx): login first arms the logout timer
            // with the previous render's session length (undefined: fires as 0 ms), cancelled only by the
            // next re-render.
            await advanceTime(SESSION_LENGTH - MINUTE);
            await expectLandingPage();

            await advanceTime(2 * MINUTE);

            await expectLoginPage();
            await expectAlert("Sessione scaduta");
            expect(heartbeatCalls()).toHaveLength(0);
        });

        it("keeps a returning user with a valid stored session token in until it expires", async () => {
            storeSession(sessionToken());
            renderWith({ infiniteSession: false }, { route: LANDING_PAGE });

            await expectLandingPage();

            await advanceTime(SESSION_LENGTH + MINUTE);

            await expectLoginPage();
            await expectAlert("Sessione scaduta");
        });

        it("sends a returning user whose stored session token has expired to the login page", async () => {
            storeSession(sessionToken(-MINUTE));
            renderWith({ infiniteSession: false }, { route: LANDING_PAGE });

            await expectLoginPage();
            // Bugs #105 and #104, recorded by it.fails in AuthContext.test.jsx, where the clock is fixed:
            // the alert reads "Token non valido" (#105), unless the stale expiring-session timer (undefined
            // delay) fires first and replaces it with "Sessione scaduta" (#104). Both outcomes are accepted
            // here, so the suite stays deterministic; once both are fixed, expect only "Sessione scaduta".
            await waitFor(() => {
                const messages = alertMessages();
                expect(messages.length).toBeGreaterThan(0);
                expect(new Set(messages).size).toBe(1);
                expect(["Token non valido", "Sessione scaduta"]).toContain(messages[0]);
            });
        });
    });

    describe("infinite session", () => {
        it("renews the session token through the heartbeat a renewal lead time before expiry", async () => {
            backendWithLoginAndHeartbeat();
            renderWith({ infiniteSession: true, timeDeducted: 5 * MINUTE });
            await logInToLandingPage(user);

            await advanceTime(SESSION_LENGTH - 5 * MINUTE - 1000);
            expect(heartbeatCalls()).toHaveLength(0);

            await advanceTime(2000);
            await waitFor(() => expect(heartbeatCalls()).toHaveLength(1));

            // Past the first session token's expiry: the renewed one keeps the user in.
            await advanceTime(10 * MINUTE);
            await expectLandingPage();
            expect(alertMessages()).toEqual([]);

            // The renewed session token is renewed in turn, before its own expiry.
            await advanceTime(SESSION_LENGTH);
            await waitFor(() => expect(heartbeatCalls()).toHaveLength(2));
            await expectLandingPage();
        });

        it("sends the heartbeat with the current session token", async () => {
            backendWithLoginAndHeartbeat();
            renderWith({ infiniteSession: true });
            await logInToLandingPage(user);
            const loginToken = JSON.parse(localStorage.getItem("accessToken"));

            await advanceTime(SESSION_LENGTH - CONFIG.timeDeducted + 1000);
            await waitFor(() => expect(heartbeatCalls()).toHaveLength(1));

            expect(heartbeatCalls()[0][0].headers.Authorization).toBe(`Bearer ${loginToken}`);
        });

        it("renews the session token at the configured interval when one is set", async () => {
            backendWithLoginAndHeartbeat();
            renderWith({ infiniteSession: true, timerInfiniteSession: 10 * MINUTE });
            await logInToLandingPage(user);

            await advanceTime(10 * MINUTE + 1000);
            await waitFor(() => expect(heartbeatCalls()).toHaveLength(1));

            await advanceTime(10 * MINUTE);
            await waitFor(() => expect(heartbeatCalls()).toHaveLength(2));
            await expectLandingPage();
        });

        it("logs the user out when the heartbeat fails", async () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            backendWithLoginAndHeartbeat({ heartbeat: (config) => { throw httpError(config, 500, { error: "Heartbeat down" }); } });
            renderWith({ infiniteSession: true });
            await logInToLandingPage(user);

            await advanceTime(SESSION_LENGTH - CONFIG.timeDeducted + 1000);

            await expectLoginPage();
            await expectAlert("Errore generico 500 Heartbeat down");
        });
    });

    describe("autologin", () => {
        it("authenticates with the backend token and reaches the landing page", async () => {
            backendWithLoginAndHeartbeat();
            renderWith({ autoLogin: true, backendToken: BACKEND_TOKEN });

            await expectLandingPage();
            expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
            // Not toHaveLength(1): autologin sends two requests when the provider mounts, #96.
            expect(heartbeatCalls().length).toBeGreaterThan(0);
            for (const [config] of heartbeatCalls()) {
                expect(config.headers.Authorization).toBe(`Bearer ${BACKEND_TOKEN}`);
            }
            expect(fakeAdapter.mock.calls.some(([config]) => isLogin(config))).toBe(false);
        });

        const networkError = (config) =>
            Object.assign(new Error("Network Error"), { config, request: {}, code: "ERR_NETWORK" });

        it.each([
            ["the server is unreachable", networkError, "Impossibile raggiungere il server.", "Controlla la connessione di rete e riprova."],
            ["the backend token is rejected", (config) => httpError(config, 401), "Token non valido o scaduto.", "Le credenziali di accesso automatico non sono più valide."],
            ["the backend token is forbidden", (config) => httpError(config, 403), "Token non valido o scaduto.", "Le credenziali di accesso automatico non sono più valide."],
            ["the server fails", (config) => httpError(config, 503), "Errore del server.", "Il servizio non è al momento disponibile. Riprova più tardi."],
            ["the backend answers another error", (config) => httpError(config, 404), "Errore 404.", "Si è verificato un errore imprevisto."],
        ])("shows the autologin fallback when %s", async (_cause, failure, message, detail) => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            backendWithLoginAndHeartbeat({ heartbeat: (config) => { throw failure(config); } });
            renderWith({ autoLogin: true, backendToken: BACKEND_TOKEN });

            expect(await screen.findByText(message)).toBeVisible();
            expect(screen.getByText(detail)).toBeVisible();
            expect(screen.getByRole("button", { name: "Riprova" })).toBeVisible();
            expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
            expect(screen.queryByRole("heading", { name: LANDING_PAGE_HEADING })).not.toBeInTheDocument();
        });

        it("shows the autologin fallback when the backend answers without a user", async () => {
            backendWithLoginAndHeartbeat({ heartbeat: (config) => respond(config, "") });
            renderWith({ autoLogin: true, backendToken: BACKEND_TOKEN });

            expect(await screen.findByText("Accesso automatico non riuscito.")).toBeVisible();
            expect(screen.getByText("Si è verificato un errore imprevisto.")).toBeVisible();
            expect(screen.queryByRole("heading", { name: LANDING_PAGE_HEADING })).not.toBeInTheDocument();
        });
    });
});
