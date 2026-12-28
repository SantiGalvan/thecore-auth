import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Login from "./Login";
import { LANDING_PAGE_HEADING, USER, renderLoginPage, storeSession } from "../../test/loginPage.jsx";

// Context collaboratori mockati tramite i loro hook (seam S3); LoginFormProvider è quello vero.
const fakes = vi.hoisted(() => ({
    config: {},
    auth: {},
}));

vi.mock("../../contexts/auth/useAuth.js", () => ({
    useAuth: () => fakes.auth,
}));

vi.mock("../../contexts/config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));

vi.mock("../../contexts/loading/useLoading.js", () => ({
    useLoading: () => ({ loadingProps: {}, loadingComponent: null }),
}));

const Logo = (props) => <svg role="img" aria-label="Company logo" {...props} />;

const renderLogin = ({ props = {}, customize, providerProps } = {}) =>
    renderLoginPage(<Login {...props} />, { customize, providerProps });

describe("Login", () => {
    beforeEach(() => {
        localStorage.clear();
        fakes.config = { firstPrivatePath: "/dashboard/", autoLogin: false };
        fakes.auth = { login: vi.fn(), autoLoginError: null, retryAutoLogin: vi.fn() };
    });

    it("shows the login form", () => {
        renderLogin();

        expect(screen.getByRole("heading", { name: "Accedi" })).toBeVisible();
        expect(screen.getByLabelText("Email")).toBeVisible();
        expect(screen.getByLabelText("Password")).toBeVisible();
        expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
        expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });

    it("shows the host app's logo beside the form", () => {
        renderLogin({ props: { Logo } });

        expect(screen.getByRole("img", { name: "Company logo" })).toBeInTheDocument();
    });

    it("sends the login from the submit button with the host app's logo on the page (#503)", async () => {
        const user = userEvent.setup();
        renderLogin({ props: { Logo } });

        await user.type(screen.getByLabelText("Email"), "ada@example.it");
        await user.type(screen.getByLabelText("Password"), "fake-password");
        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(fakes.auth.login).toHaveBeenCalledTimes(1);
        expect(fakes.auth.login).toHaveBeenCalledWith(expect.anything(), { email: "ada@example.it", password: "fake-password" }); // Password di test finta. secret-check: allow
    });

    it("shows the login form copy passed as LoginFormProvider props (#108)", () => {
        renderLogin({ providerProps: { title: "Sign in", label: "Username", buttonText: "Log in", customVersion: "v9" } });

        expect(screen.getByRole("heading", { name: "Sign in" })).toBeVisible();
        expect(screen.getByLabelText("Username")).toBeVisible();
        expect(screen.getByRole("button", { name: "Log in" })).toBeVisible();
        expect(screen.getByText("v9")).toBeVisible();
    });

    it("does not show a logo set with setLogoImg", async () => {
        // Intenzionale (#108): la pagina mostra solo la sua prop Logo; LogoImg non viene renderizzato.
        const customized = vi.fn();
        renderLogin({ customize: ({ setLogoImg }) => { setLogoImg(() => Logo); customized(); } });

        await vi.waitFor(() => expect(customized).toHaveBeenCalled());
        expect(screen.queryByRole("img")).not.toBeInTheDocument();
    });

    it("sends a user with a stored session to their landing page", async () => {
        storeSession();
        renderLogin();

        expect(await screen.findByRole("heading", { name: LANDING_PAGE_HEADING })).toBeVisible();
        expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
    });

    it.each([
        ["no session token", { token: null }],
        ["no user", { user: null }],
        ["a user without an id", { user: { email: USER.email } }],
    ])("keeps the user on the login page when the stored session has %s", (_case, session) => {
        storeSession(session);
        renderLogin();

        expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
        expect(screen.queryByRole("heading", { name: LANDING_PAGE_HEADING })).not.toBeInTheDocument();
    });

    describe("version badge", () => {
        it("shows the version from the config", () => {
            fakes.config.version = "1.2.3";
            renderLogin();

            expect(screen.getByText("1.2.3")).toBeVisible();
        });

        it("shows the host app's custom version in place of the configured one", async () => {
            fakes.config.version = "1.2.3";
            renderLogin({ customize: ({ setCustomVersion }) => setCustomVersion("Build 42") });

            expect(await screen.findByText("Build 42")).toBeVisible();
            expect(screen.queryByText("1.2.3")).not.toBeInTheDocument();
        });

        it("shows the custom version when the config has none", async () => {
            renderLogin({ customize: ({ setCustomVersion }) => setCustomVersion("Build 42") });

            expect(await screen.findByText("Build 42")).toBeVisible();
        });

        it("is not shown without a version", () => {
            const { container } = renderLogin();

            // La pagina mostra il form di login e nient'altro.
            expect(container).toHaveTextContent(/^AccediEmailPasswordAccedi$/);
        });
    });

    // jsdom non carica CSS: le classi sono l'unica traccia degli stili della host app. Le classi proprie
    // della pagina vengono verificate solo per distinguere "aggiunge" da "sostituisce".
    describe("styles", () => {
        it("adds the host app's classes to the card and the logo", async () => {
            renderLogin({
                props: { Logo },
                customize: ({ setStyleCardForm, setStyleContainerLogo, setStyleLogo }) => {
                    setStyleCardForm("my-card");
                    setStyleContainerLogo("my-logo-box");
                    setStyleLogo("my-logo");
                },
            });

            const logo = screen.getByRole("img", { name: "Company logo" });
            await vi.waitFor(() => expect(logo).toHaveClass("login-logo", "my-logo"));
            expect(logo.parentElement).toHaveClass("login-logo-container", "my-logo-box");
            expect(logo.parentElement.parentElement).toHaveClass("bg-form", "my-card");
        });

        it("replaces the page classes with the host app's style overrides", async () => {
            renderLogin({
                props: { Logo },
                customize: ({ setOverrideStyle }) => setOverrideStyle({
                    container: "my-container",
                    cardForm: "my-card",
                    containerLogo: "my-logo-box",
                    logo: "my-logo",
                }),
            });

            const logo = screen.getByRole("img", { name: "Company logo" });
            await vi.waitFor(() => expect(logo).toHaveClass("my-logo", { exact: true }));
            expect(logo.parentElement).toHaveClass("my-logo-box", { exact: true });
            expect(logo.parentElement.parentElement).toHaveClass("my-card", { exact: true });
            expect(logo.parentElement.parentElement.parentElement).toHaveClass("my-container", { exact: true });
        });
    });

    describe("accessible login", () => {
        // jsdom non carica CSS: la classe e la variabile sono l'unica traccia del colore della versione.
        const VERSION_COLOR = "--login-version-color";
        let style;

        beforeEach(() => {
            style = document.head.appendChild(document.createElement("style"));
        });

        afterEach(() => style.remove());

        it("keeps the version in the primary color it has without the key", () => {
            // Come index.css: il login accessibile scurisce il default del primario.
            style.textContent = ":root { --color-primary: #f56907; } [data-accessible-login] { --color-primary: #c2410c; }";
            fakes.config = { ...fakes.config, version: "1.2.3", accessibleLogin: true };
            const { unmount } = renderLogin();

            expect(document.documentElement.style.getPropertyValue(VERSION_COLOR)).toBe("#f56907");
            expect(screen.getByText("1.2.3")).toHaveClass("text-(color:--login-version-color)");

            unmount();
            expect(document.documentElement.style.getPropertyValue(VERSION_COLOR)).toBe("");
        });

        it("leaves the version and its color alone without the key", () => {
            fakes.config.version = "1.2.3";
            renderLogin();

            expect(screen.getByText("1.2.3")).toHaveClass("text-primary");
            expect(document.documentElement.style.getPropertyValue(VERSION_COLOR)).toBe("");
        });

        it("still replaces the page classes with the host app's style overrides", () => {
            fakes.config.accessibleLogin = true;
            renderLogin({ props: { Logo }, providerProps: { overrideStyle: { cardForm: "my-card", logo: "my-logo" } } });

            const logo = screen.getByRole("img", { name: "Company logo" });
            expect(logo).toHaveClass("my-logo", { exact: true });
            expect(logo.parentElement.parentElement).toHaveClass("my-card", { exact: true });
        });
    });

    it("sets the --vh CSS variable from the viewport height", () => {
        document.documentElement.style.removeProperty("--vh");
        renderLogin();

        expect(document.documentElement.style.getPropertyValue("--vh")).toBe(`${window.innerHeight * 0.01}px`);
    });

    describe("autologin", () => {
        beforeEach(() => {
            fakes.config.autoLogin = true;
        });

        it("shows the loader while autologin runs", () => {
            renderLogin();

            expect(screen.getByText("Loading...")).toBeVisible();
            expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
        });

        it("shows the default autologin fallback when autologin fails", () => {
            fakes.auth.autoLoginError = { request: {}, response: { status: 401 } };
            renderLogin();

            expect(screen.getByText("Token non valido o scaduto.")).toBeVisible();
            expect(screen.getByRole("button", { name: "Riprova" })).toBeVisible();
            expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
            expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
        });

        it("shows the host app's autologin fallback, with the error, when one is given", () => {
            const error = { request: {}, response: { status: 503 } };
            fakes.auth.autoLoginError = error;
            const AutoLoginFallback = ({ error }) => <p>Custom fallback: {error.response.status}</p>;
            renderLogin({ props: { AutoLoginFallback } });

            expect(screen.getByText("Custom fallback: 503")).toBeVisible();
            expect(screen.queryByText("Errore del server.")).not.toBeInTheDocument();
        });

        it("runs the autologin retry when the user retries from the default autologin fallback (#212)", async () => {
            fakes.auth.autoLoginError = { request: {} };
            const user = userEvent.setup();
            renderLogin();

            await user.click(screen.getByRole("button", { name: "Riprova" }));

            expect(fakes.auth.retryAutoLogin).toHaveBeenCalledOnce();
        });

        it("gives the host app's autologin fallback the autologin retry (#212)", async () => {
            fakes.auth.autoLoginError = { request: {} };
            const AutoLoginFallback = ({ retry }) => <button onClick={retry}>Try again</button>;
            const user = userEvent.setup();
            renderLogin({ props: { AutoLoginFallback } });

            await user.click(screen.getByRole("button", { name: "Try again" }));

            expect(fakes.auth.retryAutoLogin).toHaveBeenCalledOnce();
        });

        describe("with a credential login fallback (#213)", () => {
            beforeEach(() => {
                fakes.config.autoLoginCredentialFallback = true;
                fakes.config.version = "1.2.3";
            });

            it.each([
                ["autologin fails", () => { fakes.auth.autoLoginError = { request: {} }; }],
                ["the user logged in with credentials", () => { fakes.auth.isCredentialLogin = true; }],
            ])("shows the login page and the autologin retry when %s", (_case, arrange) => {
                arrange();
                renderLogin({ props: { Logo } });

                expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
                expect(screen.getByRole("img", { name: "Company logo" })).toBeInTheDocument();
                expect(screen.getByText("1.2.3")).toBeVisible();
                expect(screen.getByRole("button", { name: "Riprova accesso automatico" })).toBeVisible();
                expect(screen.queryByText("Impossibile raggiungere il server.")).not.toBeInTheDocument();
                expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
            });

            it("does not render the host app's autologin fallback when autologin fails", () => {
                fakes.auth.autoLoginError = { request: {} };
                const AutoLoginFallback = () => <p>Custom fallback</p>;
                renderLogin({ props: { AutoLoginFallback } });

                expect(screen.queryByText("Custom fallback")).not.toBeInTheDocument();
                expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
            });

            it("runs the autologin retry when the user clicks it", async () => {
                fakes.auth.autoLoginError = { request: {} };
                const user = userEvent.setup();
                renderLogin();

                await user.click(screen.getByRole("button", { name: "Riprova accesso automatico" }));

                expect(fakes.auth.retryAutoLogin).toHaveBeenCalledOnce();
            });

            it("shows the loader while autologin runs", () => {
                renderLogin();

                expect(screen.getByText("Loading...")).toBeVisible();
                expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
            });

            it("is ignored when autologin is off", () => {
                fakes.config.autoLogin = false;
                fakes.auth.autoLoginError = { request: {} };
                renderLogin();

                expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
                expect(screen.queryByRole("button", { name: "Riprova accesso automatico" })).not.toBeInTheDocument();
            });
        });

        it("ignores an autologin error when autologin is off", () => {
            fakes.config.autoLogin = false;
            fakes.auth.autoLoginError = { request: {} };
            renderLogin();

            expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
            expect(screen.queryByText("Impossibile raggiungere il server.")).not.toBeInTheDocument();
        });
    });
});
