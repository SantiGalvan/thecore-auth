import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link } from "react-router-dom";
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
    infiniteSession: false,
    timeDeducted: 60000,
    stopLoaderOnFinish: true,
    clearLoginFormOnError: true,
    sileoToastEnabled: false,
    isDevelopment: false,
};

const USER = { id: 7, email: "ada@example.it", admin: false };
const CREDENTIALS = { email: "ada@example.it", password: "correct-horse" }; // Fake test credentials. secret-check: allow
const LANDING_PAGE = `${CONFIG.firstPrivatePath}${USER.id}`;
const LANDING_PAGE_HEADING = `Email: ${USER.email}`;

const base64Url = (value) => btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

// An unsigned session token valid for an hour: the package only decodes it.
const sessionToken = () =>
    `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url({ exp: Math.floor(Date.now() / 1000) + 3600 })}.signature`;

// The backend authenticates CREDENTIALS, answering with `returning` and a session token in the
// `token` header; any other credentials get a 401.
const backendAuthenticates = ({ returning = USER } = {}) => {
    fakeAdapter.mockImplementation(async (config) => {
        if (config.method === "post" && config.url === CONFIG.authenticatedEndpoint) {
            const { auth } = JSON.parse(config.data);
            if (auth.email === CREDENTIALS.email && auth.password === CREDENTIALS.password) {
                return { ...respond(config, returning), headers: { token: sessionToken() } };
            }
            throw httpError(config, 401, { error: "Invalid credentials" });
        }
        throw new Error(`Unexpected request in test: ${config.method} ${config.url}`);
    });
};

// The host app with a link to `path` beside it: the user's way back to a URL (address bar, history).
const appWithLinkTo = async (path) => {
    const { default: App } = await import("../App.jsx");
    return (
        <>
            <Link to={path}>Go to {path}</Link>
            <App />
        </>
    );
};

// A host app that adds an admin route, guarded by AuthAdmin, to the private routes.
const hostAppWithAdminRoute = async () => {
    const { RouteProvider } = await import("../contexts/route/RouteContext.jsx");
    const { default: PackageRoutes } = await import("../routes/PackageRoutes.jsx");
    const { default: AuthAdmin } = await import("../middlewares/admin/AuthAdmin.jsx");
    const adminRoute = { path: "/admin", element: <AuthAdmin><h1>Admin area</h1></AuthAdmin> };
    return (
        <>
            <Link to="/admin">Go to /admin</Link>
            <RouteProvider privateRoutes={[adminRoute]}>
                <PackageRoutes />
            </RouteProvider>
        </>
    );
};

const alertMessages = () => screen.queryAllByRole("alert").map((alert) => alert.textContent);

// Waits until the alert on screen shows `message` (DefaultLayout renders it more than once, #101).
const expectAlert = (message) => waitFor(() => {
    const messages = alertMessages();
    expect(messages.length).toBeGreaterThan(0);
    expect(messages.every((shown) => shown === message)).toBe(true);
});

const expectLoginPage = async () => {
    expect(await screen.findByRole("button", { name: "Accedi" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: LANDING_PAGE_HEADING })).not.toBeInTheDocument();
};

const logIn = async (user, { email, password } = CREDENTIALS) => {
    await user.type(await screen.findByLabelText("Email"), email);
    await user.type(screen.getByLabelText("Password"), password);
    await user.click(screen.getByRole("button", { name: "Accedi" }));
};

const logInToLandingPage = async (user) => {
    await logIn(user);
    await screen.findByRole("heading", { name: LANDING_PAGE_HEADING });
};

describe("login, logout and route access with the real provider tree", () => {
    // Re-imported per test: fetchAxiosConfig caches its instance, with the alert of the tree that
    // created it, in module state (see "Isolation traps" in docs/agents/testing.md).
    let renderAppTree;

    beforeEach(async () => {
        vi.resetModules();
        ({ renderAppTree } = await import("./renderAppTree.jsx"));
        localStorage.clear();
        sessionStorage.clear();
        fakeAdapter.mockReset();
        stubFetch({ config: CONFIG });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("takes a user who logs in with valid credentials to the landing page", async () => {
        const user = userEvent.setup();
        backendAuthenticates();
        renderAppTree();

        await logIn(user);

        expect(await screen.findByRole("heading", { name: LANDING_PAGE_HEADING })).toBeVisible();
        expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
    });

    it("shows an alert and keeps the login form when the credentials are wrong", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const user = userEvent.setup();
        backendAuthenticates();
        renderAppTree();

        await logIn(user, { email: CREDENTIALS.email, password: "wrong-password" }); // secret-check: allow

        await expectAlert("Autenticazione negata");
        await expectLoginPage();
    });

    it("sends a user who logs out back to the login page and keeps the landing page closed", async () => {
        const user = userEvent.setup();
        backendAuthenticates();
        const { unmount } = renderAppTree({ ui: await appWithLinkTo(LANDING_PAGE) });
        await logInToLandingPage(user);

        await user.click(screen.getByRole("button", { name: "Logout" }));

        await expectLoginPage();
        await expectAlert("Hai effettuato il logout");

        await user.click(screen.getByRole("link", { name: `Go to ${LANDING_PAGE}` }));

        await expectAlert("Non sei autorizzato");
        await expectLoginPage();

        // Reopening the landing page in a fresh page load: the session is gone from storage too.
        unmount();
        renderAppTree({ route: LANDING_PAGE });

        await expectLoginPage();
    });

    it.fails("shows a single alert to the user who logs out (#101)", async () => {
        const user = userEvent.setup();
        backendAuthenticates();
        renderAppTree();
        await logInToLandingPage(user);

        await user.click(screen.getByRole("button", { name: "Logout" }));

        await expectAlert("Hai effettuato il logout");
        expect(alertMessages()).toEqual(["Hai effettuato il logout"]);
    });

    it("sends a user who is not authenticated from a private route to the login page", async () => {
        renderAppTree({ route: LANDING_PAGE });

        await expectLoginPage();
        await expectAlert("Non sei autorizzato");
        expect(fakeAdapter).not.toHaveBeenCalled();
    });

    it("denies the admin route to a user without admin rights", async () => {
        const user = userEvent.setup();
        backendAuthenticates({ returning: { ...USER, admin: false } });
        renderAppTree({ ui: await hostAppWithAdminRoute() });
        await logInToLandingPage(user);

        await user.click(screen.getByRole("link", { name: "Go to /admin" }));

        await expectAlert("Non puoi accedere a questa pagina");
        expect(screen.queryByRole("heading", { name: "Admin area" })).not.toBeInTheDocument();
        expect(await screen.findByRole("heading", { name: LANDING_PAGE_HEADING })).toBeVisible();
    });
});
