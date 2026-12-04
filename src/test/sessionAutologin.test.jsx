import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeAdapter, httpError, respond, stubFetch } from "./network.js";
import { sessionToken, storeSession } from "./session.js";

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

const isLogin = (config) => config.method === "post" && config.url === CONFIG.authenticatedEndpoint;
const isHeartbeat = (config) => config.method === "get" && config.url === CONFIG.heartbeatEndpoint;
const heartbeatCalls = () => fakeAdapter.mock.calls.filter(([config]) => isHeartbeat(config));

// The backend: CREDENTIALS log in with a fresh session token in the `token` header; the heartbeat
// answers with `heartbeat(config)`, by default the user and a fresh session token.
const backendWithLoginAndHeartbeat = ({ heartbeat = (config) => ({ ...respond(config, USER), headers: { token: sessionToken(SESSION_LENGTH) } }) } = {}) => {
    fakeAdapter.mockImplementation(async (config) => {
        if (isLogin(config)) {
            const { auth } = JSON.parse(config.data);
            if (auth.email === CREDENTIALS.email && auth.password === CREDENTIALS.password) {
                return { ...respond(config, USER), headers: { token: sessionToken(SESSION_LENGTH) } };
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

// Waits until the alert on screen shows `message`.
const expectAlert = (message) => waitFor(() => expect(alertMessages()).toEqual([message]));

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

            await advanceTime(SESSION_LENGTH - MINUTE);
            await expectLandingPage();

            await advanceTime(2 * MINUTE);

            await expectLoginPage();
            await expectAlert("Sessione scaduta");
            expect(heartbeatCalls()).toHaveLength(0);
        });

        it("keeps a returning user with a valid stored session token in until it expires", async () => {
            storeSession({ token: sessionToken(SESSION_LENGTH), user: USER });
            renderWith({ infiniteSession: false }, { route: LANDING_PAGE });

            await expectLandingPage();

            await advanceTime(SESSION_LENGTH + MINUTE);

            await expectLoginPage();
            await expectAlert("Sessione scaduta");
        });

        it("sends a returning user whose stored session token has expired to the login page", async () => {
            storeSession({ token: sessionToken(-MINUTE), user: USER });
            renderWith({ infiniteSession: false }, { route: LANDING_PAGE });

            await expectLoginPage();
            await expectAlert("Sessione scaduta");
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
            expect(heartbeatCalls()).toHaveLength(1);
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

        it("retries autologin in place, showing the loader, when the user clicks Riprova (#212)", async () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            const reload = vi.fn();
            vi.stubGlobal("location", { ...window.location, reload });
            let answer;
            let attempts = 0;
            backendWithLoginAndHeartbeat({
                heartbeat: (config) => {
                    attempts += 1;
                    if (attempts === 1) throw networkError(config);
                    return new Promise((resolve) => { answer = () => resolve(respond(config, USER)); });
                },
            });
            renderWith({ autoLogin: true, backendToken: BACKEND_TOKEN });

            await user.click(await screen.findByRole("button", { name: "Riprova" }));

            expect(await screen.findByText("Loading...")).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "Riprova" })).not.toBeInTheDocument();
            await waitFor(() => expect(answer).toBeDefined());
            answer();

            await expectLandingPage();
            expect(heartbeatCalls()).toHaveLength(2);
            expect(reload).not.toHaveBeenCalled();
        });

        it("shows the autologin fallback with the new error when the retry fails again (#212)", async () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            let attempts = 0;
            backendWithLoginAndHeartbeat({
                heartbeat: (config) => {
                    attempts += 1;
                    throw attempts === 1 ? networkError(config) : httpError(config, 503);
                },
            });
            renderWith({ autoLogin: true, backendToken: BACKEND_TOKEN });

            await user.click(await screen.findByRole("button", { name: "Riprova" }));

            expect(await screen.findByText("Errore del server.")).toBeVisible();
            expect(screen.queryByText("Impossibile raggiungere il server.")).not.toBeInTheDocument();
            expect(screen.getByRole("button", { name: "Riprova" })).toBeVisible();
            expect(heartbeatCalls()).toHaveLength(2);
        });
    });

    describe("credential login fallback (#213)", () => {
        const FALLBACK_CONFIG = { autoLogin: true, autoLoginCredentialFallback: true, backendToken: BACKEND_TOKEN };
        const RETRY_BUTTON = "Riprova accesso automatico";

        const autologinError = (config) =>
            Object.assign(new Error("Network Error"), { config, request: {}, code: "ERR_NETWORK" });

        const expectLoginPageWithRetry = async () => {
            await expectLoginPage();
            expect(screen.getByRole("button", { name: RETRY_BUTTON })).toBeVisible();
            expect(screen.queryByRole("button", { name: "Riprova" })).not.toBeInTheDocument();
        };

        // The backend: CREDENTIALS log in with a session token; the heartbeat rejects the backend
        // token while `backendTokenWorks()` is false and answers a session token's heartbeat.
        const backendRejectingBackendToken = ({ backendTokenWorks = () => false } = {}) => {
            backendWithLoginAndHeartbeat({
                heartbeat: (config) => {
                    const isAutologin = config.headers.Authorization === `Bearer ${BACKEND_TOKEN}`;
                    if (isAutologin && !backendTokenWorks()) throw autologinError(config);
                    return { ...respond(config, USER), headers: { token: sessionToken(SESSION_LENGTH) } };
                },
            });
        };

        const autologinCalls = () =>
            heartbeatCalls().filter(([config]) => config.headers.Authorization === `Bearer ${BACKEND_TOKEN}`);

        beforeEach(() => {
            vi.spyOn(console, "error").mockImplementation(() => {});
        });

        it("shows the login form and the autologin retry, not the autologin fallback, when autologin fails", async () => {
            backendRejectingBackendToken();
            renderWith(FALLBACK_CONFIG);

            await expectLoginPageWithRetry();
            expect(screen.queryByText("Impossibile raggiungere il server.")).not.toBeInTheDocument();
            expect(autologinCalls()).toHaveLength(1);
        });

        it("retries autologin in place, showing the loader, and reaches the landing page", async () => {
            const reload = vi.fn();
            vi.stubGlobal("location", { ...window.location, reload });
            let works = false;
            backendRejectingBackendToken({ backendTokenWorks: () => works });
            renderWith(FALLBACK_CONFIG);
            await expectLoginPageWithRetry();

            works = true;
            await user.click(screen.getByRole("button", { name: RETRY_BUTTON }));

            await expectLandingPage();
            expect(autologinCalls()).toHaveLength(2);
            expect(reload).not.toHaveBeenCalled();
        });

        it("goes back to the login form with the autologin retry when the retry fails again", async () => {
            backendRejectingBackendToken();
            renderWith(FALLBACK_CONFIG);
            await expectLoginPageWithRetry();

            await user.click(screen.getByRole("button", { name: RETRY_BUTTON }));

            await waitFor(() => expect(autologinCalls()).toHaveLength(2));
            await expectLoginPageWithRetry();
            expect(alertMessages()).toEqual([]);
        });

        it("ends a credential session at expiry on the login form, without an automatic autologin", async () => {
            backendRejectingBackendToken();
            renderWith({ ...FALLBACK_CONFIG, infiniteSession: false });
            await expectLoginPageWithRetry();
            await logInToLandingPage(user);

            await advanceTime(SESSION_LENGTH + MINUTE);

            await expectLoginPageWithRetry();
            await expectAlert("Sessione scaduta");
            expect(autologinCalls()).toHaveLength(1);
        });

        it("ends a credential session rejected with 401 on the login form, without an automatic autologin", async () => {
            let attempts = 0;
            backendWithLoginAndHeartbeat({
                heartbeat: (config) => {
                    attempts += 1;
                    throw attempts === 1 ? autologinError(config) : httpError(config, 401);
                },
            });
            renderWith({ ...FALLBACK_CONFIG, infiniteSession: true });
            await expectLoginPageWithRetry();
            await logInToLandingPage(user);

            await advanceTime(SESSION_LENGTH - CONFIG.timeDeducted + 1000);

            await expectLoginPageWithRetry();
            await advanceTime(MINUTE);
            expect(heartbeatCalls()).toHaveLength(2);
        });

        it("renews a credential session through the heartbeat like a session without autologin", async () => {
            backendRejectingBackendToken();
            renderWith({ ...FALLBACK_CONFIG, infiniteSession: true });
            await expectLoginPageWithRetry();
            await logInToLandingPage(user);

            await advanceTime(SESSION_LENGTH - CONFIG.timeDeducted + 1000);

            await waitFor(() => expect(heartbeatCalls()).toHaveLength(2));
            expect(heartbeatCalls()[1][0].headers.Authorization).not.toBe(`Bearer ${BACKEND_TOKEN}`);
            await expectLandingPage();
        });

        it("keeps a returning user with a valid stored session token on the page, without autologin", async () => {
            backendRejectingBackendToken({ backendTokenWorks: () => true });
            storeSession({ token: sessionToken(SESSION_LENGTH), user: USER });
            renderWith({ ...FALLBACK_CONFIG, infiniteSession: false }, { route: LANDING_PAGE });

            await expectLandingPage();
            await advanceTime(MINUTE);
            await expectLandingPage();
            // An expiring session sends no heartbeat: any heartbeat would be an autologin, which
            // the request interceptor sends with the stored session token.
            expect(heartbeatCalls()).toHaveLength(0);
        });

        it("sends a returning user whose stored session token has expired to the login form, without autologin", async () => {
            backendRejectingBackendToken({ backendTokenWorks: () => true });
            storeSession({ token: sessionToken(-MINUTE), user: USER });
            renderWith({ ...FALLBACK_CONFIG, infiniteSession: false }, { route: LANDING_PAGE });

            await expectLoginPageWithRetry();
            await expectAlert("Sessione scaduta");
            expect(heartbeatCalls()).toHaveLength(0);
        });

        it("authenticates with the backend token when autologin succeeds, without showing the form", async () => {
            backendRejectingBackendToken({ backendTokenWorks: () => true });
            renderWith(FALLBACK_CONFIG);

            await expectLandingPage();
            expect(screen.queryByRole("button", { name: RETRY_BUTTON })).not.toBeInTheDocument();
            expect(autologinCalls()).toHaveLength(1);
        });

        it("is ignored when autologin is off", async () => {
            backendWithLoginAndHeartbeat();
            renderWith({ ...FALLBACK_CONFIG, autoLogin: false });

            await expectLoginPage();
            expect(screen.queryByRole("button", { name: RETRY_BUTTON })).not.toBeInTheDocument();
            expect(heartbeatCalls()).toHaveLength(0);
        });
    });
});
