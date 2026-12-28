import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import SmartLogin from "./SmartLogin";
import { CREDENTIALS, LANDING_PAGE_HEADING, renderLoginPage, storeSession, typeCredentials } from "../../test/loginPage.jsx";

// Context collaboratori mockati tramite i loro hook (seam S3); LoginFormProvider è quello vero.
const fakes = vi.hoisted(() => ({
    config: {},
    login: vi.fn(),
}));

vi.mock("../../contexts/auth/useAuth.js", () => ({
    useAuth: () => ({ login: fakes.login }),
}));

vi.mock("../../contexts/config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));

const Logo = (props) => <svg {...props} />;

const renderSmartLogin = ({ props = {}, customize, providerProps } = {}) =>
    renderLoginPage(<SmartLogin {...props} />, { customize, providerProps });

// Un login che il test risolve quando vuole: la pagina lo attende.
const pendingLogin = () => {
    let settle;
    fakes.login.mockImplementation(() => new Promise((resolve) => { settle = resolve; }));
    return (isLoggedIn) => act(async () => settle(isLoggedIn));
};

const page = () => screen.getByRole("main", { name: "Pagina di accesso" });
const card = () => screen.getByRole("form", { name: "Form di accesso" }).parentElement;
const background = () => page().querySelector(".lp-bg");

const setViewport = (width, height) => {
    Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: height, configurable: true });
};

describe("SmartLogin", () => {
    const { innerWidth, innerHeight } = window;

    beforeEach(() => {
        localStorage.clear();
        setViewport(1024, 768);
        fakes.config = { firstPrivatePath: "/dashboard/", clearLoginFormOnError: false };
        fakes.login.mockReset();
        fakes.login.mockResolvedValue(false);
    });

    afterEach(() => {
        setViewport(innerWidth, innerHeight);
        vi.restoreAllMocks();
    });

    it("does not read accessibleLogin nor passwordReveal (ADR 0018)", () => {
        fakes.config.accessibleLogin = true;
        fakes.config.passwordReveal = "toggle";
        renderSmartLogin({ props: { showPasswordToggle: false } });

        expect(document.documentElement).not.toHaveAttribute("data-accessible-login");
        expect(screen.queryByRole("button", { name: "Mostra password" })).not.toBeInTheDocument();
    });

    it("shows the login form", () => {
        renderSmartLogin();

        expect(page()).toBeVisible();
        expect(screen.getByRole("heading", { name: "Accedi" })).toBeVisible();
        const email = screen.getByLabelText("Email");
        expect(email).toHaveAttribute("type", "email");
        expect(email).toHaveAttribute("placeholder", "example@example.it");
        expect(email).toHaveFocus();
        expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
        expect(screen.getByRole("button", { name: "Accedi" })).toBeEnabled();
    });

    it("shows the copy the host app sets", async () => {
        renderSmartLogin({
            customize: ({ setTitle, setLabel, setType, setPlaceholder, setButtonText }) => {
                setTitle("Welcome back");
                setLabel("Username");
                setType("text");
                setPlaceholder("your.username");
                setButtonText("Sign in");
            },
        });

        expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeVisible();
        expect(screen.getByLabelText("Username")).toHaveAttribute("type", "text");
        expect(screen.getByLabelText("Username")).toHaveAttribute("placeholder", "your.username");
        expect(screen.getByRole("button", { name: "Sign in" })).toBeVisible();
    });

    it("sends a user with a stored session to their landing page", async () => {
        storeSession();
        renderSmartLogin();

        expect(await screen.findByRole("heading", { name: LANDING_PAGE_HEADING })).toBeVisible();
    });

    it("keeps a user without a stored session on the login page", () => {
        storeSession({ token: null });
        renderSmartLogin();

        expect(page()).toBeVisible();
        expect(screen.queryByRole("heading", { name: LANDING_PAGE_HEADING })).not.toBeInTheDocument();
    });

    describe("login", () => {
        it("logs the user in with the credentials typed", async () => {
            const user = userEvent.setup();
            renderSmartLogin();
            await typeCredentials(user);

            await user.click(screen.getByRole("button", { name: "Accedi" }));

            expect(fakes.login).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: "submit" }), CREDENTIALS);
        });

        it("locks the form while the login runs and unlocks it when it ends", async () => {
            const settleLogin = pendingLogin();
            const user = userEvent.setup();
            renderSmartLogin();
            await typeCredentials(user);

            await user.click(screen.getByRole("button", { name: "Accedi" }));

            const busy = screen.getByRole("button", { name: "Accesso in corso…" });
            expect(busy).toBeDisabled();
            expect(busy).toHaveAttribute("aria-busy", "true");
            expect(busy).not.toHaveTextContent("Accedi");
            expect(screen.getByLabelText("Email")).toBeDisabled();
            expect(screen.getByLabelText("Password")).toBeDisabled();

            await settleLogin();

            expect(screen.getByRole("button", { name: "Accedi" })).toBeEnabled();
            expect(screen.getByLabelText("Email")).toBeEnabled();
            expect(screen.getByLabelText("Password")).toBeEnabled();
        });

        it("sends one login while one is running", async () => {
            pendingLogin();
            const user = userEvent.setup();
            renderSmartLogin();
            await typeCredentials(user);
            const form = screen.getByRole("form", { name: "Form di accesso" });

            await user.click(screen.getByRole("button", { name: "Accedi" }));
            // Eccezione a "pilota ogni interazione con user-event": il pulsante e i campi sono
            // ormai disabilitati, quindi nessun utente può reinviare; uno script della host app invece sì.
            await act(async () => form.requestSubmit());

            expect(fakes.login).toHaveBeenCalledOnce();
        });

        it("lets the user retry after a failed login", async () => {
            // Il login vero gestisce da sé un fallimento: si risolve senza lasciare la pagina.
            const user = userEvent.setup();
            renderSmartLogin();
            await typeCredentials(user, { email: CREDENTIALS.email, password: "wrong-password" }); // secret-check: allow
            await user.click(screen.getByRole("button", { name: "Accedi" }));

            await user.clear(screen.getByLabelText("Password"));
            await user.type(screen.getByLabelText("Password"), CREDENTIALS.password);
            await user.click(screen.getByRole("button", { name: "Accedi" }));

            expect(fakes.login).toHaveBeenCalledTimes(2);
            expect(fakes.login).toHaveBeenLastCalledWith(expect.objectContaining({ type: "submit" }), CREDENTIALS);
        });

        it("keeps the credentials typed after a failed login when clearLoginFormOnError is off", async () => {
            fakes.login.mockResolvedValue(false);
            const user = userEvent.setup();
            renderSmartLogin();
            await typeCredentials(user);

            await user.click(screen.getByRole("button", { name: "Accedi" }));

            expect(fakes.login).toHaveBeenCalledOnce();
            expect(screen.getByLabelText("Email")).toHaveValue(CREDENTIALS.email);
            expect(screen.getByLabelText("Password")).toHaveValue(CREDENTIALS.password);
        });

        it("empties both fields once a login fails when clearLoginFormOnError is on", async () => {
            // Intenzionale (#109): come in Login, e solo quando l'esito è noto.
            fakes.config.clearLoginFormOnError = true;
            const settleLogin = pendingLogin();
            const user = userEvent.setup();
            renderSmartLogin();
            await typeCredentials(user);

            await user.click(screen.getByRole("button", { name: "Accedi" }));
            expect(screen.getByLabelText("Email")).toHaveValue(CREDENTIALS.email);
            expect(screen.getByLabelText("Password")).toHaveValue(CREDENTIALS.password);
            await settleLogin(false);

            expect(screen.getByLabelText("Email")).toHaveValue("");
            expect(screen.getByLabelText("Password")).toHaveValue("");
        });

        it.each([false, true])("empties only the password after a successful login (clearLoginFormOnError: %s)", async (clearLoginFormOnError) => {
            // Intenzionale (#109): nessuna password resta nel form una volta che l'utente è autenticato.
            fakes.config.clearLoginFormOnError = clearLoginFormOnError;
            fakes.login.mockResolvedValue(true);
            const user = userEvent.setup();
            renderSmartLogin();
            await typeCredentials(user);

            await user.click(screen.getByRole("button", { name: "Accedi" }));

            expect(screen.getByLabelText("Email")).toHaveValue(CREDENTIALS.email);
            expect(screen.getByLabelText("Password")).toHaveValue("");
        });
    });

    describe("password toggle", () => {
        it("lets the user show and hide the password", async () => {
            const user = userEvent.setup();
            renderSmartLogin();
            const password = screen.getByLabelText("Password");

            await user.click(screen.getByRole("button", { name: "Mostra password" }));
            expect(password).toHaveAttribute("type", "text");

            await user.click(screen.getByRole("button", { name: "Nascondi password" }));
            expect(password).toHaveAttribute("type", "password");
        });

        it("is not shown when showPasswordToggle is off", () => {
            renderSmartLogin({ props: { showPasswordToggle: false } });

            expect(screen.queryByRole("button", { name: "Mostra password" })).not.toBeInTheDocument();
        });
    });

    describe("logo", () => {
        it("shows the host app's logo beside the form in landscape", () => {
            renderSmartLogin({ props: { Logo } });

            expect(screen.getByRole("img", { name: "Logo aziendale" })).toHaveClass("login-logo");
            expect(page()).toHaveAttribute("data-logo-pos", "left");
            expect(card()).toHaveClass("flex-row");
            expect(card().querySelector(".lp-divider")).not.toBeNull();
        });

        it("shows the logo above the form when logoPosition is top", () => {
            renderSmartLogin({ props: { Logo, logoPosition: "top" } });

            expect(page()).toHaveAttribute("data-logo-pos", "top");
            expect(card()).toHaveClass("flex-col");
            expect(card().querySelector(".lp-divider")).toBeNull();
        });

        it("moves the logo above the form when the device turns to portrait", () => {
            renderSmartLogin({ props: { Logo } });

            act(() => {
                setViewport(400, 800);
                window.dispatchEvent(new Event("resize"));
            });

            expect(page()).toHaveAttribute("data-logo-pos", "top");
            expect(card()).toHaveClass("flex-col");
        });

        it("is not shown without a Logo", () => {
            renderSmartLogin();

            expect(screen.queryByRole("img")).not.toBeInTheDocument();
            expect(card().querySelector(".lp-divider")).toBeNull();
        });
    });

    // jsdom non carica CSS: le classi e i data attribute sono l'unica traccia delle prop di layout.
    describe("card", () => {
        it.each([
            [undefined, ["lp-card-glass", "lp-card-minimal"]],
            ["solid", ["lp-card-glass", "lp-card-minimal"]],
            ["glass", ["lp-card-minimal"]],
            ["minimal", ["lp-card-glass"]],
        ])("has the %s variant", (cardVariant, otherVariants) => {
            renderSmartLogin({ props: { cardVariant } });

            expect(card()).toHaveClass("bg-form");
            if (cardVariant === "glass" || cardVariant === "minimal") expect(card()).toHaveClass(`lp-card-${cardVariant}`);
            for (const other of otherVariants) expect(card()).not.toHaveClass(other);
        });

        it.each([
            [undefined, "justify-center"],
            ["center", "justify-center"],
            ["left", "justify-start"],
            ["right", "justify-end"],
        ])("is aligned for cardPosition %s", (cardPosition, alignment) => {
            renderSmartLogin({ props: { cardPosition } });

            expect(card().parentElement).toHaveClass(alignment);
        });

        it("animates its entrance unless animateEntrance is off", () => {
            const { unmount } = renderSmartLogin();
            expect(card()).toHaveClass("lp-animate");
            unmount();

            renderSmartLogin({ props: { animateEntrance: false } });
            expect(card()).not.toHaveClass("lp-animate");
        });
    });

    describe("background", () => {
        it("has the default overlay", () => {
            renderSmartLogin();

            expect(background()).toHaveStyle({ opacity: "0.5", backgroundColor: "#f1f1f1" });
            expect(background().style.backgroundImage).toBe("");
        });

        it("shows the host app's image with its overlay", () => {
            renderSmartLogin({ props: { backgroundSrc: "/bg.jpg", overlayOpacity: 0.8, overlayColor: "#000000" } });

            expect(background()).toHaveStyle({ opacity: "0.8", backgroundColor: "#000000" });
            expect(background().style.backgroundImage).toBe('url("/bg.jpg")');
        });
    });

    describe("version badge", () => {
        it("shows the version from the config", () => {
            fakes.config.version = "1.2.3";
            renderSmartLogin();

            expect(screen.getByLabelText("Versione applicazione")).toHaveTextContent("1.2.3");
        });

        it("shows the host app's custom version in place of the configured one", async () => {
            fakes.config.version = "1.2.3";
            renderSmartLogin({ customize: ({ setCustomVersion }) => setCustomVersion("Build 42") });

            expect(await screen.findByText("Build 42")).toBeVisible();
            expect(screen.queryByText("1.2.3")).not.toBeInTheDocument();
        });

        it("is not shown without a version", () => {
            renderSmartLogin();

            expect(screen.queryByLabelText("Versione applicazione")).not.toBeInTheDocument();
        });
    });

    describe("styles", () => {
        it("adds the host app's classes to the card and the logo", async () => {
            renderSmartLogin({
                props: { Logo },
                customize: ({ setStyleCardForm, setStyleContainerLogo, setStyleLogo }) => {
                    setStyleCardForm("my-card");
                    setStyleContainerLogo("my-logo-box");
                    setStyleLogo("my-logo");
                },
            });

            const logo = screen.getByRole("img", { name: "Logo aziendale" });
            await vi.waitFor(() => expect(logo).toHaveClass("login-logo", "my-logo"));
            expect(logo.parentElement).toHaveClass("login-logo-container", "my-logo-box");
            expect(card()).toHaveClass("bg-form", "my-card");
        });

        it("applies the host app's style overrides", async () => {
            renderSmartLogin({
                props: { Logo },
                customize: ({ setStyleCardForm, setStyleContainerLogo, setStyleLogo, setOverrideStyle }) => {
                    setStyleCardForm("style-card");
                    setStyleContainerLogo("style-logo-box");
                    setStyleLogo("style-logo");
                    setOverrideStyle({
                        cardForm: "my-card",
                        containerLogo: "my-logo-box",
                        logo: "my-logo",
                        form: "my-form",
                        title: "my-title",
                        containerEmail: "my-email",
                        containerPassword: "my-password", // Un nome di classe. secret-check: allow
                        containerButton: "my-button-box",
                        button: "my-button",
                    });
                },
            });

            const button = screen.getByRole("button", { name: "Accedi" });
            // Gli override di card, logo e pulsante si aggiungono alle classi della pagina; gli altri le sostituiscono.
            await vi.waitFor(() => expect(button).toHaveClass("bg-primary", "my-button"));
            const logo = screen.getByRole("img", { name: "Logo aziendale" });
            expect(logo).toHaveClass("login-logo", "my-logo");
            expect(logo).not.toHaveClass("style-logo");
            expect(logo.parentElement).toHaveClass("login-logo-container", "my-logo-box");
            expect(logo.parentElement).not.toHaveClass("style-logo-box");
            expect(card()).toHaveClass("bg-form", "my-card");
            expect(card()).not.toHaveClass("style-card");
            expect(button.parentElement).toHaveClass("my-button-box", { exact: true });
            expect(screen.getByRole("form", { name: "Form di accesso" })).toHaveClass("my-form", { exact: true });
            expect(screen.getByRole("heading", { name: "Accedi" })).toHaveClass("my-title", { exact: true });
            expect(screen.getByLabelText("Email").parentElement).toHaveClass("my-email", { exact: true });
            expect(screen.getByLabelText("Password").parentElement.parentElement).toHaveClass("my-password", { exact: true });
        });
    });

    it("shows the login form copy and classes passed as LoginFormProvider props (#108)", () => {
        renderSmartLogin({
            props: { Logo },
            providerProps: { title: "Sign in", placeholder: "your.username", buttonText: "Log in", styleCardForm: "my-card" },
        });

        expect(screen.getByRole("heading", { name: "Sign in" })).toBeVisible();
        expect(screen.getByPlaceholderText("your.username")).toBeVisible();
        expect(screen.getByRole("button", { name: "Log in" })).toBeVisible();
        expect(card()).toHaveClass("my-card");
    });

    it("throws outside a LoginFormProvider", () => {
        // Intenzionale (#108): come Login, SmartLogin va montato dentro un LoginFormProvider.
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(() => render(<MemoryRouter><SmartLogin /></MemoryRouter>)).toThrow("Non puoi modificare La login");
    });

    it("sets the --vh CSS variable from the viewport height", () => {
        document.documentElement.style.removeProperty("--vh");
        renderSmartLogin();

        expect(document.documentElement.style.getPropertyValue("--vh")).toBe(`${window.innerHeight * 0.01}px`);
    });
});
