import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link } from "react-router-dom";
import { fakeAdapter, httpError, networkError, respond, stubFetch } from "./network.js";
import { sessionToken } from "./session.js";
import { PROVIDER_TREE_TIMEOUTS, warmUpProviderTree } from "./coldStart.js";

vi.mock("axios", async (importOriginal) =>
    (await import("./network.js")).mockAxiosModule(importOriginal));

// Primo test del file a freddo: vedi src/test/coldStart.js (#363).
vi.setConfig(PROVIDER_TREE_TIMEOUTS);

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
const CREDENTIALS = { email: "ada@example.it", password: "correct-horse" }; // Credenziali di test finte. secret-check: allow
const LANDING_PAGE = `${CONFIG.firstPrivatePath}${USER.id}`;
const LANDING_PAGE_HEADING = `Email: ${USER.email}`;

// Il backend autentica CREDENTIALS, rispondendo con `returning` e un session token nell'header
// `token`; qualsiasi altra credenziale riceve un 401.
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

// La host app con accanto un link a `path`: il modo dell'utente per tornare a un URL (barra degli indirizzi, cronologia).
const appWithLinkTo = async (path) => {
    const { default: App } = await import("../App.jsx");
    return (
        <>
            <Link to={path}>Go to {path}</Link>
            <App />
        </>
    );
};

// Una host app che aggiunge alle route private una route admin, protetta da AuthAdmin.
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

// Attende finché l'alert a schermo mostra `message`.
const expectAlert = (message) => waitFor(() => expect(alertMessages()).toEqual([message]));

// Lascia il tempo di comparire a un alert già richiesto, che AlertProvider mostra in modo asincrono:
// senza attesa, verificare che non ce ne siano passerebbe sempre.
const settleAlerts = () => act(() => new Promise((resolve) => setTimeout(resolve, 200)));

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
    beforeAll(warmUpProviderTree);

    // Reimportato per ogni test: fetchAxiosConfig mette in cache la sua istanza, con l'alert dell'albero che
    // l'ha creata, nello stato del modulo (vedi "Isolation traps" in docs/agents/testing.md).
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

    it("goes from the loader straight to the landing page, without showing the login page again (#529)", async () => {
        const user = userEvent.setup();
        backendAuthenticates();
        renderAppTree();
        await screen.findByRole("button", { name: "Accedi" });

        // Ciò che l'utente vede a ogni aggiornamento del DOM, senza ripetizioni consecutive: lo stato
        // intermedio dura un solo commit, quindi una query dopo il login non lo troverebbe.
        const shownScreens = [];
        // Durante il fade-out il loader è trasparente ai click e la pagina sotto si vede già: conta la pagina (#533).
        const recordScreen = () => {
            const loader = screen.queryByRole("status");
            let current = "other";
            if (loader && loader.style.pointerEvents !== "none") current = "loader";
            else if (screen.queryByRole("button", { name: "Accedi" })) current = "login page";
            else if (screen.queryByRole("heading", { name: LANDING_PAGE_HEADING })) current = "landing page";
            if (shownScreens.at(-1) !== current) shownScreens.push(current);
        };
        const observer = new MutationObserver(recordScreen);
        observer.observe(document.body, { subtree: true, childList: true, attributes: true });

        try {
            await logInToLandingPage(user);
            await waitFor(() => expect(shownScreens.at(-1)).toBe("landing page"));
        } finally {
            observer.disconnect();
        }

        expect(shownScreens).toEqual(["login page", "loader", "landing page"]);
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

    describe("login without an answer or without a session (#504)", () => {
        const UNREACHABLE = "Impossibile raggiungere il server. Controlla la connessione di rete e riprova.";

        beforeEach(() => {
            vi.spyOn(console, "error").mockImplementation(() => {});
        });

        it("tells the user that the server is unreachable when the login gets no response", async () => {
            const user = userEvent.setup();
            fakeAdapter.mockImplementation(async (config) => { throw networkError(config); });
            renderAppTree();

            await logIn(user);

            await expectAlert(UNREACHABLE);
            await expectLoginPage();
        });

        it("shows the text of axiosErrors.networkError when the config sets it", async () => {
            stubFetch({ config: { ...CONFIG, axiosErrors: { ...CONFIG.axiosErrors, networkError: "Server offline" } } });
            const user = userEvent.setup();
            fakeAdapter.mockImplementation(async (config) => { throw networkError(config); });
            renderAppTree();

            await logIn(user);

            await expectAlert("Server offline");
        });

        it("does not ask getAxiosErrorMessage for the text, because there is no status", async () => {
            const getAxiosErrorMessage = vi.fn(() => "Testo della host app");
            const user = userEvent.setup();
            fakeAdapter.mockImplementation(async (config) => { throw networkError(config); });
            renderAppTree({ authProps: { getAxiosErrorMessage } });

            await logIn(user);

            await expectAlert(UNREACHABLE);
            expect(getAxiosErrorMessage).not.toHaveBeenCalled();
        });

        it("keeps the alert of the error status, and no other, when the server answers with an error", async () => {
            const user = userEvent.setup();
            fakeAdapter.mockImplementation(async (config) => { throw httpError(config, 503, { error: "Manutenzione" }); });
            renderAppTree();

            await logIn(user);

            await expectAlert("Errore generico 503 Manutenzione");
            await expectLoginPage();
        });

        it("tells the user, with the loader gone, when the login response opens no session", async () => {
            // Con stopLoaderOnFinish disattivato il loader coprirebbe l'alert per sempre.
            stubFetch({ config: { ...CONFIG, stopLoaderOnFinish: false } });
            const user = userEvent.setup();
            fakeAdapter.mockImplementation(async (config) => respond(config, USER));
            renderAppTree();

            await logIn(user);

            await expectAlert(CONFIG.axiosErrors.defaultMessage);
            await expectLoginPage();
            // Il loader esce dalla pagina alla fine del fade-out (#533).
            await waitFor(() => expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument());
        });
    });

    describe("one login at a time and focus after a failure (#505)", () => {
        const WRONG_CREDENTIALS = { email: CREDENTIALS.email, password: "wrong-password" }; // secret-check: allow

        beforeEach(() => {
            vi.spyOn(console, "error").mockImplementation(() => {});
        });

        // Registra se il campo era visibile ogni volta che ha ricevuto il focus: un browser vero
        // ignora il focus su un campo nascosto dal loader, jsdom no.
        const recordFocus = (field) => {
            const visibilities = [];
            field.addEventListener("focus", () => visibilities.push(!field.closest(".hidden")));
            return visibilities;
        };

        it("sends one request for two submits, and a new one after the failure", async () => {
            // Il loader a tempo finisce prima della risposta: il form torna visibile a login in corso.
            stubFetch({ config: { ...CONFIG, clearLoginFormOnError: false, useCustomLoginTimeout: true, customLoginTimeout: 20 } });
            const user = userEvent.setup();
            let answer;
            fakeAdapter.mockImplementationOnce((config) => new Promise((_resolve, reject) => {
                answer = () => reject(httpError(config, 401));
            }));
            renderAppTree();
            await logIn(user);
            await waitFor(() => expect(screen.getByLabelText("Password")).toBeVisible());

            expect(screen.getByRole("button", { name: "Accedi" })).toBeDisabled();
            await user.type(screen.getByLabelText("Password"), "{Enter}");
            expect(fakeAdapter).toHaveBeenCalledOnce();

            answer();
            await expectAlert("Autenticazione negata");
            backendAuthenticates();
            await user.click(screen.getByRole("button", { name: "Accedi" }));

            expect(await screen.findByRole("heading", { name: LANDING_PAGE_HEADING })).toBeVisible();
            expect(fakeAdapter).toHaveBeenCalledTimes(2);
        });

        it.each([
            ["the password field when the form keeps its values", false, "Password"],
            ["the first field when clearLoginFormOnError empties the form", true, "Email"],
        ])("moves the focus to %s, once the form is visible again", async (_case, clearLoginFormOnError, label) => {
            stubFetch({ config: { ...CONFIG, clearLoginFormOnError } });
            const user = userEvent.setup();
            backendAuthenticates();
            renderAppTree();
            await user.type(await screen.findByLabelText("Email"), WRONG_CREDENTIALS.email);
            await user.type(screen.getByLabelText("Password"), WRONG_CREDENTIALS.password);
            const focusedWhileVisible = recordFocus(screen.getByLabelText(label));

            await user.click(screen.getByRole("button", { name: "Accedi" }));

            await waitFor(() => expect(screen.getByLabelText(label)).toHaveFocus());
            expect(screen.getByLabelText(label)).toBeVisible();
            expect(focusedWhileVisible).toEqual([true]);
        });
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

        // L'alert del logout resta l'unico: il passaggio al login non ne aggiunge altri (#543).
        await expectLoginPage();
        await settleAlerts();
        expect(alertMessages()).toEqual(["Hai effettuato il logout"]);

        // Riapre la landing page con un nuovo caricamento di pagina: la sessione è sparita anche dallo storage.
        unmount();
        renderAppTree({ route: LANDING_PAGE });

        await expectLoginPage();
    });

    it("shows a single alert to the user who logs out (#101)", async () => {
        const user = userEvent.setup();
        backendAuthenticates();
        renderAppTree();
        await logInToLandingPage(user);

        await user.click(screen.getByRole("button", { name: "Logout" }));

        await expectAlert("Hai effettuato il logout");
        expect(alertMessages()).toEqual(["Hai effettuato il logout"]);
    });

    it("sends a user without a stored session from a private route to the login page without an alert (#543)", async () => {
        renderAppTree({ route: LANDING_PAGE });

        await expectLoginPage();
        await settleAlerts();
        expect(alertMessages()).toEqual([]);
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
