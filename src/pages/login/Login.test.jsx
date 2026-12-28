import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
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
        // jsdom non carica CSS: la classe è l'unica traccia del colore.
        it.each([true, false])("keeps the version and the autologin retry in the primary color (accessibleLogin: %s)", (accessibleLogin) => {
            fakes.config = { ...fakes.config, version: "1.2.3", autoLogin: true, autoLoginCredentialFallback: true, accessibleLogin };
            fakes.auth.autoLoginError = { request: {} };
            renderLogin();

            expect(screen.getByText("1.2.3")).toHaveClass("text-primary");
            expect(screen.getByRole("button", { name: "Riprova accesso automatico" })).toHaveClass("text-primary");
        });

        it("still replaces the page classes with the host app's style overrides", () => {
            fakes.config.accessibleLogin = true;
            renderLogin({ props: { Logo }, providerProps: { overrideStyle: { cardForm: "my-card", logo: "my-logo" } } });

            const logo = screen.getByRole("img", { name: "Company logo" });
            expect(logo).toHaveClass("my-logo", { exact: true });
            expect(logo.parentElement.parentElement).toHaveClass("my-card", { exact: true });
        });

        // jsdom non carica CSS: l'attributo sul root è l'unica traccia dell'overlay più scuro del loader (#523).
        describe("loader overlay", () => {
            const DARK_OVERLAY = "data-accessible-login-page";

            it.each([
                ["with the form", {}, null],
                ["while autologin runs", { autoLogin: true }, null],
                ["with the autologin fallback", { autoLogin: true }, { request: {} }],
            ])("is darker while the login page is open %s, and as before once it closes", (_case, config, autoLoginError) => {
                fakes.config = { ...fakes.config, ...config, accessibleLogin: true };
                fakes.auth.autoLoginError = autoLoginError;
                const { unmount } = renderLogin();

                expect(document.documentElement).toHaveAttribute(DARK_OVERLAY);

                unmount();
                expect(document.documentElement).not.toHaveAttribute(DARK_OVERLAY);
            });

            it.each([["absent", {}], ["false", { accessibleLogin: false }]])("does not change when accessibleLogin is %s", (_case, config) => {
                fakes.config = { ...fakes.config, ...config, autoLogin: true };
                renderLogin();

                expect(document.documentElement).not.toHaveAttribute(DARK_OVERLAY);
            });
        });
    });

    // jsdom non carica CSS: classi e stili inline sono l'unica traccia dell'aspetto. Layout e contrasto si
    // verificano nel browser (#521).
    describe("visual options (#521)", () => {
        const getLogo = () => screen.getByRole("img", { name: "Company logo" });
        const getCard = () => getLogo().parentElement.parentElement;
        const getContainer = () => getCard().parentElement;
        const queryBackground = (container) => container.querySelector(".login-background");
        const queryDivider = (container) => container.querySelector(".login-divider");

        it("renders the same page as before without them", () => {
            const { container } = renderLogin({ props: { Logo } });

            expect(container.querySelector("#login-page")).not.toHaveAttribute("data-login-background");
            expect(queryBackground(container)).toBeNull();
            expect(queryDivider(container)).toBeNull();
            expect(getContainer()).toHaveClass("login-container container mx-auto flex items-center justify-center min-h-screen", { exact: true });
            expect(getCard()).toHaveClass("bg-form card-style card-size flex flex-col sm:flex-row sm:items-center justify-center", { exact: true });
        });

        describe("background", () => {
            it("draws the host app's image, color and opacity in place of the default background", () => {
                const { container } = renderLogin({ props: { backgroundSrc: "/images/office.jpg", backgroundColor: "rgb(26, 26, 46)", backgroundOpacity: 0.8 } });

                expect(container.querySelector("#login-page")).toHaveAttribute("data-login-background");
                expect(queryBackground(container)).toHaveAttribute("aria-hidden", "true");
                const { style } = queryBackground(container);
                expect(style.backgroundImage).toBe('url("/images/office.jpg")');
                expect(style.backgroundColor).toBe("rgb(26, 26, 46)");
                expect(style.opacity).toBe("0.8");
            });

            it.each([
                ["image", { backgroundSrc: "/office.jpg" }, "background-image"],
                ["color", { backgroundColor: "rgb(26, 26, 46)" }, "background-color"],
                ["opacity", { backgroundOpacity: 0 }, "opacity"],
            ])("keeps the default of the other values when only the %s is given", (_case, props, property) => {
                const { container } = renderLogin({ props });

                const { style } = queryBackground(container);
                const VISUAL_PROPERTIES = ["background-image", "background-color", "opacity"];
                expect(VISUAL_PROPERTIES.filter((name) => style.getPropertyValue(name) !== "")).toEqual([property]);
            });

            it("keeps the default background when the values are empty", () => {
                const { container } = renderLogin({ props: { backgroundSrc: "", backgroundColor: "", backgroundOpacity: null } });

                expect(queryBackground(container)).toBeNull();
            });

            it.each([
                ["spaces", "/my office (1).jpg"],
                ["quotes", `/the "new" boss's office.jpg`],
                ["a backslash", "/office\\"],
                ["a line break", "/office\n.jpg"],
                ["an attempt to add declarations", `x"); position: fixed; color: red; background-image: url("y`],
            ])("takes an image URL with %s as one URL, and nothing else", (_case, backgroundSrc) => {
                const { container } = renderLogin({ props: { backgroundSrc } });

                const { style } = queryBackground(container);
                expect(style.backgroundImage).toMatch(/^url\("(?:[^"\\]|\\.)*"\)$/);
                expect(style.position).toBe("");
                expect(style.color).toBe("");
            });
        });

        describe("card", () => {
            it("shows the glass card in place of the solid one", () => {
                renderLogin({ props: { Logo, cardVariant: "glass" } });

                expect(getCard()).toHaveClass("login-card-glass", "card-style", "card-size");
                expect(getCard()).not.toHaveClass("bg-form");
            });

            it("keeps the version above the glass card, which reaches it on low screens", () => {
                fakes.config.version = "1.2.3";
                renderLogin({ props: { cardVariant: "glass" } });

                expect(screen.getByText("1.2.3").style.zIndex).toBe("1");
            });

            it.each([
                ["left", "justify-start"],
                ["right", "justify-end"],
            ])("moves the card to the %s", (cardPosition, className) => {
                renderLogin({ props: { Logo, cardPosition } });

                expect(getContainer()).toHaveClass("login-container", className);
                expect(getContainer()).not.toHaveClass("justify-center");
            });

            it("puts the logo above the form", () => {
                renderLogin({ props: { Logo, logoPosition: "top" } });

                expect(getCard()).toHaveClass("login-card-logo-top", "flex-col");
                expect(getCard()).not.toHaveClass("sm:flex-row");
            });

            it.each([
                ["solid", "center", "left"],
                ["minimal", "bottom", "right"],
                ["constructor", "constructor", "constructor"],
                [null, null, null],
            ])("looks as by default with cardVariant %s, cardPosition %s and logoPosition %s", (cardVariant, cardPosition, logoPosition) => {
                const { unmount } = renderLogin({ props: { Logo } });
                const defaults = [getCard().className, getContainer().className];
                unmount();

                renderLogin({ props: { Logo, cardVariant, cardPosition, logoPosition } });

                expect([getCard().className, getContainer().className]).toEqual(defaults);
            });
        });

        describe("divider", () => {
            it("separates the logo from the form", () => {
                const { container } = renderLogin({ props: { Logo, showDivider: true } });

                const divider = queryDivider(container);
                expect(divider).toHaveAttribute("aria-hidden", "true");
                expect(divider.previousElementSibling).toContainElement(getLogo());
                expect(divider.nextElementSibling).toContainElement(screen.getByLabelText("Email"));
            });

            it.each([
                ["there is no logo", {}],
                ["the logo is above the form", { Logo, logoPosition: "top" }],
            ])("is not drawn when %s", (_case, props) => {
                const { container } = renderLogin({ props: { showDivider: true, ...props } });

                expect(queryDivider(container)).toBeNull();
            });
        });

        describe("entrance animation", () => {
            // jsdom non ha AnimationEvent: React ascolta allora il nome con il prefisso.
            const endAnimation = (element) => fireEvent(element, new Event("webkitAnimationEnd", { bubbles: true }));

            it("runs once: the loader that hides the page during a login does not start it again", () => {
                renderLogin({ props: { Logo, animateEntrance: true } });
                expect(getCard()).toHaveClass("login-card-entrance");

                // L'animazione di un figlio, per esempio del logo della host app, non conta.
                endAnimation(getLogo());
                expect(getCard()).toHaveClass("login-card-entrance");

                endAnimation(getCard());
                expect(getCard()).not.toHaveClass("login-card-entrance");
            });
        });

        it("keep the host app's added classes", () => {
            renderLogin({
                props: { Logo, cardVariant: "glass", logoPosition: "top", animateEntrance: true },
                providerProps: { styleCardForm: "my-card" },
            });

            expect(getCard()).toHaveClass("login-card-glass", "login-card-logo-top", "login-card-entrance", "my-card");
        });

        it("give way to the host app's style overrides", () => {
            renderLogin({
                props: { Logo, cardVariant: "glass", cardPosition: "left", logoPosition: "top", animateEntrance: true },
                providerProps: { overrideStyle: { container: "my-container", cardForm: "my-card" } },
            });

            expect(getCard()).toHaveClass("my-card", { exact: true });
            expect(getContainer()).toHaveClass("my-container", { exact: true });
        });

        it("keep the space for the autologin retry below the form", () => {
            fakes.config = { ...fakes.config, autoLogin: true, autoLoginCredentialFallback: true };
            fakes.auth.autoLoginError = { request: {} };
            renderLogin({ props: { Logo, cardVariant: "glass", cardPosition: "right", logoPosition: "top", backgroundSrc: "/office.jpg" } });

            expect(getContainer()).toHaveClass("login-retry-space");
            expect(screen.getByRole("button", { name: "Riprova accesso automatico" })).toBeVisible();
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

            expect(screen.getByText("Caricamento...")).toBeVisible();
            expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
        });

        it("shows the default autologin fallback when autologin fails", () => {
            fakes.auth.autoLoginError = { request: {}, response: { status: 401 } };
            renderLogin();

            expect(screen.getByText("Token non valido o scaduto.")).toBeVisible();
            expect(screen.getByRole("button", { name: "Riprova" })).toBeVisible();
            expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
            expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();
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
                expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();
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

                expect(screen.getByText("Caricamento...")).toBeVisible();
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
