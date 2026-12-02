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

const base64Url = (value) => btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

// An unsigned session token valid for an hour: the package only decodes it.
const sessionToken = () =>
    `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url({ exp: Math.floor(Date.now() / 1000) + 3600 })}.signature`;

// The backend accepts CREDENTIALS and answers with `user` and a session token in the `token` header.
const backendAccepts = (user = USER) => {
    fakeAdapter.mockImplementation(async (config) => {
        if (config.method === "post" && config.url === CONFIG.authenticatedEndpoint) {
            const { auth } = JSON.parse(config.data);
            if (auth.email === CREDENTIALS.email && auth.password === CREDENTIALS.password) {
                return { ...respond(config, user), headers: { token: sessionToken() } };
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

// Waits until the alert on screen shows `message`.
// Current behavior, intent unclear: DefaultLayout renders every alert twice, #101.
const expectAlert = (message) => waitFor(() =>
    expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual([message, message]));

const logIn = async (user, { email, password } = CREDENTIALS) => {
    await user.type(await screen.findByLabelText("Email"), email);
    await user.type(screen.getByLabelText("Password"), password);
    await user.click(screen.getByRole("button", { name: "Accedi" }));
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
        backendAccepts();
        renderAppTree();

        await logIn(user);

        expect(await screen.findByRole("heading", { name: "Email: ada@example.it" })).toBeVisible();
        expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
    });

    it("shows an alert and keeps the login form when the credentials are wrong", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const user = userEvent.setup();
        backendAccepts();
        renderAppTree();

        await logIn(user, { email: CREDENTIALS.email, password: "wrong-password" }); // secret-check: allow

        await expectAlert("Autenticazione negata");
        expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
        expect(screen.queryByRole("heading", { name: /^Email:/ })).not.toBeInTheDocument();
    });

    it("sends a user who logs out back to the login page and keeps the landing page closed", async () => {
        const user = userEvent.setup();
        backendAccepts();
        renderAppTree({ ui: await appWithLinkTo("/dashboard/7") });
        await logIn(user);
        await screen.findByRole("heading", { name: "Email: ada@example.it" });

        await user.click(screen.getByRole("button", { name: "Logout" }));

        expect(await screen.findByRole("button", { name: "Accedi" })).toBeVisible();
        await expectAlert("Hai effettuato il logout");
        expect(screen.queryByRole("heading", { name: /^Email:/ })).not.toBeInTheDocument();

        await user.click(screen.getByRole("link", { name: "Go to /dashboard/7" }));

        await expectAlert("Non sei autorizzato");
        expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
        expect(screen.queryByRole("heading", { name: /^Email:/ })).not.toBeInTheDocument();
    });

    it("sends a user who is not authenticated from a private route to the login page", async () => {
        renderAppTree({ route: "/dashboard/7" });

        expect(await screen.findByRole("button", { name: "Accedi" })).toBeVisible();
        await expectAlert("Non sei autorizzato");
        expect(screen.queryByRole("heading", { name: /^Email:/ })).not.toBeInTheDocument();
        expect(fakeAdapter).not.toHaveBeenCalled();
    });

    it("denies the admin route to a user without admin rights", async () => {
        const user = userEvent.setup();
        backendAccepts({ ...USER, admin: false });
        renderAppTree({ ui: await hostAppWithAdminRoute() });
        await logIn(user);
        await screen.findByRole("heading", { name: "Email: ada@example.it" });

        await user.click(screen.getByRole("link", { name: "Go to /admin" }));

        await expectAlert("Non puoi accedere a questa pagina");
        expect(screen.queryByRole("heading", { name: "Admin area" })).not.toBeInTheDocument();
        expect(await screen.findByRole("heading", { name: "Email: ada@example.it" })).toBeVisible();
    });
});
