import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginForm from "./LoginForm";
import { LoginFormProvider } from "../../contexts/login/LoginFormContext.jsx";
import { CREDENTIALS, renderInLoginForm, typeCredentials } from "../../test/loginPage.jsx";

// Collaboratori del vero LoginFormProvider, mockati tramite i loro hook (seam S3).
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

vi.mock("../../contexts/loading/useLoading.js", () => ({
    useLoading: () => ({ isLoading: false }),
}));

const renderLoginForm = (options) => renderInLoginForm(<LoginForm />, options);

// Un login che termina con `isLoggedIn` come esito, come fa quello vero.
const loginEndingWith = (isLoggedIn) => fakes.login.mockImplementation(async (event) => {
    event.preventDefault();
    return isLoggedIn;
});

describe("LoginForm", () => {
    beforeEach(() => {
        fakes.config = { clearLoginFormOnError: false };
        fakes.login.mockReset();
        // Il login vero impedisce al browser di inviare il form.
        fakes.login.mockImplementation((event) => event.preventDefault());
    });

    it("shows the default login form", () => {
        renderLoginForm();

        expect(screen.getByRole("heading", { name: "Accedi" })).toBeVisible();
        const email = screen.getByLabelText("Email");
        expect(email).toHaveAttribute("type", "email");
        expect(email).toHaveAttribute("placeholder", "example@example.it");
        expect(email).toHaveFocus();
        expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
        expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
    });

    it("logs the user in with the credentials typed", async () => {
        const user = userEvent.setup();
        renderLoginForm();
        await typeCredentials(user);

        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(fakes.login).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: "submit" }), CREDENTIALS);
    });

    it("logs the user in when they press Enter in the password field", async () => {
        const user = userEvent.setup();
        renderLoginForm();
        await typeCredentials(user);

        await user.keyboard("{Enter}");

        expect(fakes.login).toHaveBeenCalledExactlyOnceWith(expect.anything(), CREDENTIALS);
    });

    it("keeps the credentials typed after a failed login when clearLoginFormOnError is off", async () => {
        loginEndingWith(false);
        const user = userEvent.setup();
        renderLoginForm();
        await typeCredentials(user);

        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(fakes.login).toHaveBeenCalledOnce();
        expect(screen.getByLabelText("Email")).toHaveValue(CREDENTIALS.email);
        expect(screen.getByLabelText("Password")).toHaveValue(CREDENTIALS.password);
    });

    it("keeps the credentials typed while the login is pending when clearLoginFormOnError is on", async () => {
        // Intenzionale (#109): i campi si svuotano solo quando l'esito del login è noto.
        fakes.config = { clearLoginFormOnError: true };
        fakes.login.mockImplementation((event) => {
            event.preventDefault();
            return new Promise(() => {});
        });
        const user = userEvent.setup();
        renderLoginForm();
        await typeCredentials(user);

        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(screen.getByLabelText("Email")).toHaveValue(CREDENTIALS.email);
        expect(screen.getByLabelText("Password")).toHaveValue(CREDENTIALS.password);
    });

    it("empties both fields after a failed login when clearLoginFormOnError is on", async () => {
        // Intenzionale (#109): un login fallito svuota entrambi i campi quando la host app lo chiede.
        fakes.config = { clearLoginFormOnError: true };
        loginEndingWith(false);
        const user = userEvent.setup();
        renderLoginForm();
        await typeCredentials(user);

        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(screen.getByLabelText("Email")).toHaveValue("");
        expect(screen.getByLabelText("Password")).toHaveValue("");
    });

    it.each([false, true])("empties only the password after a successful login (clearLoginFormOnError: %s)", async (clearLoginFormOnError) => {
        // Intenzionale (#109): nessuna password resta nel form una volta che l'utente è autenticato.
        fakes.config = { clearLoginFormOnError };
        loginEndingWith(true);
        const user = userEvent.setup();
        renderLoginForm();
        await typeCredentials(user);

        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(screen.getByLabelText("Email")).toHaveValue(CREDENTIALS.email);
        expect(screen.getByLabelText("Password")).toHaveValue("");
    });

    it("shows the copy the host app sets", async () => {
        renderLoginForm({
            customize: ({ setTitle, setLabel, setType, setPlaceholder, setButtonText }) => {
                setTitle("Welcome back");
                setLabel("Username");
                setType("text");
                setPlaceholder("your.username");
                setButtonText("Sign in");
            },
        });

        expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeVisible();
        const username = screen.getByLabelText("Username");
        expect(username).toHaveAttribute("type", "text");
        expect(username).toHaveAttribute("placeholder", "your.username");
        expect(screen.getByRole("button", { name: "Sign in" })).toBeVisible();
    });

    it("sends what the user types in a custom identifier field as the email", async () => {
        const user = userEvent.setup();
        renderLoginForm({ customize: ({ setLabel, setType }) => { setLabel("Username"); setType("text"); } });

        await user.type(await screen.findByLabelText("Username"), "ada");
        await user.type(screen.getByLabelText("Password"), CREDENTIALS.password);
        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(fakes.login).toHaveBeenCalledExactlyOnceWith(expect.anything(), { email: "ada", password: CREDENTIALS.password });
    });

    it("replaces its classes with the host app's style overrides", async () => {
        const overrideStyle = {
            form: "my-form",
            title: "my-title",
            containerEmail: "my-email",
            containerPassword: "my-password", // Un nome di classe. secret-check: allow
            containerButton: "my-button-box",
            button: "my-button",
        };
        renderLoginForm({ customize: ({ setOverrideStyle }) => setOverrideStyle(overrideStyle) });

        const button = await screen.findByRole("button", { name: "Accedi" });
        await vi.waitFor(() => expect(button).toHaveClass("my-button", { exact: true }));
        expect(button.parentElement).toHaveClass("my-button-box", { exact: true });
        expect(button.closest("form")).toHaveClass("my-form", { exact: true });
        expect(screen.getByRole("heading", { name: "Accedi" })).toHaveClass("my-title", { exact: true });
        expect(screen.getByLabelText("Email").parentElement).toHaveClass("my-email", { exact: true });
        expect(screen.getByLabelText("Password").parentElement).toHaveClass("my-password", { exact: true });
    });

    it("tells password managers and the on-screen keyboard what the fields are", () => {
        renderLoginForm();

        const email = screen.getByLabelText("Email");
        expect(email).toHaveAttribute("autocomplete", "username");
        expect(email).toHaveAttribute("name", "email");
        expect(email).toHaveAttribute("autocapitalize", "none");
        const password = screen.getByLabelText("Password");
        expect(password).toHaveAttribute("autocomplete", "current-password");
        expect(password).toHaveAttribute("name", "password");
    });

    it("ignores a submit while a login is running and accepts a new one after a failure", async () => {
        let endLogin;
        fakes.login.mockImplementation((event) => {
            event.preventDefault();
            return new Promise((resolve) => { endLogin = resolve; });
        });
        const user = userEvent.setup();
        renderLoginForm();
        await typeCredentials(user);
        const button = screen.getByRole("button", { name: "Accedi" });

        await user.click(button);

        expect(button).toBeDisabled();
        // Un submit che non passa dal bottone: ignorato, ma senza lasciare che il browser invii il form.
        // fireEvent perché user-event, come il browser, non invia un form con il bottone disabilitato.
        const isNotPrevented = fireEvent.submit(button.closest("form"));
        expect(isNotPrevented).toBe(false);
        expect(fakes.login).toHaveBeenCalledOnce();

        await act(async () => endLogin(false));

        expect(button).toBeEnabled();
        await user.click(button);
        expect(fakes.login).toHaveBeenCalledTimes(2);
    });

    describe("accessible login", () => {
        const showButton = () => screen.queryByRole("button", { name: "Mostra password" });

        beforeEach(() => {
            fakes.config = { clearLoginFormOnError: false, accessibleLogin: true, passwordReveal: "timed" };
        });

        it.each([["absent", {}], ["false", { accessibleLogin: false }]])("is off when the key is %s", (_case, config) => {
            fakes.config = config;
            renderLoginForm();

            expect(showButton()).not.toBeInTheDocument();
            expect(document.documentElement).not.toHaveAttribute("data-accessible-login");
            expect(screen.getByLabelText("Password")).not.toHaveAttribute("spellcheck");
        });

        // jsdom non carica CSS: l'attributo sul root è l'unica traccia dei colori e delle dimensioni.
        it("applies its look only while the form is on the page", () => {
            const { unmount } = renderLoginForm();
            expect(document.documentElement).toHaveAttribute("data-accessible-login");

            unmount();
            expect(document.documentElement).not.toHaveAttribute("data-accessible-login");
        });

        it("shows and hides the typed password, which starts hidden", async () => {
            const user = userEvent.setup();
            renderLoginForm();
            await typeCredentials(user);
            const password = screen.getByLabelText("Password");
            expect(password).toHaveAttribute("type", "password");

            await user.click(showButton());

            expect(password).toHaveAttribute("type", "text");
            expect(password).toHaveValue(CREDENTIALS.password);
            expect(showButton()).not.toBeInTheDocument();

            await user.click(screen.getByRole("button", { name: "Nascondi password" }));

            expect(password).toHaveAttribute("type", "password");
            expect(showButton()).toBeVisible();
            expect(fakes.login).not.toHaveBeenCalled();
        });

        it("hides the password again at every submit", async () => {
            loginEndingWith(false);
            const user = userEvent.setup();
            renderLoginForm();
            await typeCredentials(user);

            for (const attempt of [1, 2]) {
                await user.click(showButton());
                expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");

                await user.click(screen.getByRole("button", { name: "Accedi" }));

                expect(fakes.login).toHaveBeenCalledTimes(attempt);
                expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
                expect(showButton()).toBeVisible();
            }
        });

        it("keeps the browser from correcting or checking the shown password", () => {
            renderLoginForm();

            const password = screen.getByLabelText("Password");
            expect(password).toHaveAttribute("spellcheck", "false");
            expect(password).toHaveAttribute("autocorrect", "off");
            expect(password).toHaveAttribute("autocapitalize", "none");
        });

        describe("password reveal", () => {
            const password = () => screen.getByLabelText("Password");
            const pass = (ms) => act(() => vi.advanceTimersByTime(ms));

            const press = (button) => fireEvent.click(button);

            // Orologio finto fermo: con shouldAdvanceTime la deriva in tempo reale potrebbe superare il margine prima
            // dei 10 secondi. user-event non funziona con l'orologio fermo: qui si usa fireEvent.
            beforeEach(() => {
                vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
            });

            afterEach(() => {
                vi.useRealTimers();
                vi.restoreAllMocks();
            });

            const renderWithMode = (passwordReveal) => {
                fakes.config = { ...fakes.config, passwordReveal };
                return renderLoginForm();
            };

            it("ends by itself after 10 seconds when the key is timed", () => {
                renderWithMode("timed");
                press(showButton());

                pass(9_000);
                expect(password()).toHaveAttribute("type", "text");

                pass(1_000);
                expect(password()).toHaveAttribute("type", "password");
                expect(showButton()).toBeVisible();
            });

            it("is not prolonged by typing", () => {
                renderWithMode("timed");
                press(showButton());
                pass(6_000);

                fireEvent.change(password(), { target: { value: "abc" } });
                expect(password()).toHaveAttribute("type", "text");
                pass(4_000);

                expect(password()).toHaveAttribute("type", "password");
                expect(password()).toHaveValue("abc");
            });

            it("lasts a full 10 seconds again when the user hides and shows the password", () => {
                renderWithMode("timed");
                press(showButton());
                pass(6_000);
                press(screen.getByRole("button", { name: "Nascondi password" }));
                expect(password()).toHaveAttribute("type", "password");
                press(showButton());

                pass(9_000);
                expect(password()).toHaveAttribute("type", "text");

                pass(1_000);
                expect(password()).toHaveAttribute("type", "password");
            });

            it("lasts until the user hides the password when the key is toggle", () => {
                renderWithMode("toggle");
                press(showButton());

                pass(3_600_000);
                expect(password()).toHaveAttribute("type", "text");

                press(screen.getByRole("button", { name: "Nascondi password" }));
                expect(password()).toHaveAttribute("type", "password");
            });

            it.each(["timed", "toggle"])("ends when the page goes to the background (%s)", (mode) => {
                const visibility = vi.spyOn(document, "visibilityState", "get");
                const changeVisibility = (state) => {
                    visibility.mockReturnValue(state);
                    fireEvent(document, new Event("visibilitychange"));
                };
                renderWithMode(mode);
                press(showButton());

                changeVisibility("visible");
                expect(password()).toHaveAttribute("type", "text");

                changeVisibility("hidden");
                expect(password()).toHaveAttribute("type", "password");
                changeVisibility("visible");
                expect(password()).toHaveAttribute("type", "password");
            });

            it("leaves no timer nor listener when the form leaves the page", () => {
                const added = vi.spyOn(document, "addEventListener");
                const removed = vi.spyOn(document, "removeEventListener");
                const visibilityListeners = (spy) => spy.mock.calls.filter(([type]) => type === "visibilitychange").map(([, listener]) => listener);
                const { unmount } = renderWithMode("timed");
                press(showButton());
                expect(vi.getTimerCount()).toBe(1);
                expect(visibilityListeners(added)).toHaveLength(1);

                unmount();

                expect(vi.getTimerCount()).toBe(0);
                expect(visibilityListeners(removed)).toEqual(visibilityListeners(added));
            });

            it.each([["absent", undefined], ["never", "never"]])("is excluded, without a warning, when the key is %s", (_case, mode) => {
                const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
                renderWithMode(mode);

                expect(showButton()).not.toBeInTheDocument();
                expect(password()).toHaveAttribute("type", "password");
                // jsdom non carica CSS: le classi sono l'unica traccia dello spazio e del bottone nativo di Edge.
                expect(password()).not.toHaveClass("pr-12");
                expect(password()).toHaveClass("[&::-ms-reveal]:hidden");
                expect(consoleWarn).not.toHaveBeenCalled();
            });

            it("ends, and does not come back, when a new config excludes it", () => {
                const { rerender } = renderWithMode("toggle");
                const applyMode = (passwordReveal) => {
                    fakes.config = { ...fakes.config, passwordReveal };
                    rerender(<LoginFormProvider><LoginForm /></LoginFormProvider>);
                };
                press(showButton());

                applyMode("never");
                expect(password()).toHaveAttribute("type", "password");

                applyMode("toggle");
                expect(password()).toHaveAttribute("type", "password");
            });

            describe("with an unknown value", () => {
                let consoleWarn;
                let FreshLoginForm;
                let FreshProvider;

                // Il warning esce una volta per caricamento della pagina: moduli nuovi a ogni test.
                beforeEach(async () => {
                    consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
                    vi.resetModules();
                    FreshLoginForm = (await import("./LoginForm")).default;
                    FreshProvider = (await import("../../contexts/login/LoginFormContext.jsx")).LoginFormProvider;
                });

                const renderFresh = (config) => {
                    fakes.config = { ...fakes.config, ...config };
                    return render(<FreshProvider><FreshLoginForm /></FreshProvider>);
                };

                it.each(["", null, true, "Timed", 10])("is excluded, with a warning (%j)", (value) => {
                    renderFresh({ passwordReveal: value });

                    expect(showButton()).not.toBeInTheDocument();
                    expect(consoleWarn).toHaveBeenCalledOnce();
                    expect(consoleWarn).toHaveBeenCalledWith(expect.stringContaining("passwordReveal"));
                    expect(consoleWarn).toHaveBeenCalledWith(expect.stringContaining(JSON.stringify(value)));
                });

                it("warns once per page load", () => {
                    renderFresh({ passwordReveal: "Timed" }).unmount();
                    renderFresh({ passwordReveal: "Timed" });

                    expect(consoleWarn).toHaveBeenCalledOnce();
                });

                it("does not warn with the accessible login off, which does not read the key", () => {
                    renderFresh({ accessibleLogin: false, passwordReveal: "Timed" });

                    expect(consoleWarn).not.toHaveBeenCalled();
                });
            });
        });

        it("still replaces its classes with the host app's style overrides", () => {
            renderLoginForm({
                providerProps: { overrideStyle: { containerPassword: "my-password", button: "my-button" } }, // Nomi di classe. secret-check: allow
            });

            expect(screen.getByRole("button", { name: "Accedi" })).toHaveClass("my-button", { exact: true });
            expect(screen.getByText("Password").parentElement).toHaveClass("my-password", { exact: true });
            expect(screen.getByLabelText("Password").closest(".my-password")).toContainElement(showButton());
        });
    });

    describe("heading", () => {
        // Il CSS del pacchetto, che jsdom non carica: --title-display vale none finché la host app non lo cambia.
        const setTitleDisplay = (value) => {
            style.textContent = `.show-title { display: ${value}; }`;
        };
        let style;

        beforeEach(() => {
            style = document.head.appendChild(document.createElement("style"));
        });

        afterEach(() => style.remove());

        it("stays available to screen readers when --title-display hides the title", () => {
            setTitleDisplay("none");
            renderLoginForm({ providerProps: { title: "Benvenuto" } });

            expect(screen.getByRole("heading", { level: 1, name: "Benvenuto" })).toBeInTheDocument();
        });

        it("is only the title when the host app displays it", () => {
            setTitleDisplay("block");
            renderLoginForm({ providerProps: { title: "Benvenuto" } });

            // getByRole fallisce se resta anche l'heading per gli screen reader.
            expect(screen.getByRole("heading", { name: "Benvenuto" })).toBeVisible();
        });

        it("follows a title that the host app displays only on some screen sizes", () => {
            setTitleDisplay("none");
            renderLoginForm({ providerProps: { title: "Benvenuto" } });

            setTitleDisplay("block");
            fireEvent(window, new Event("resize"));

            // getByRole fallisce se resta anche l'heading per gli screen reader.
            expect(screen.getByRole("heading", { name: "Benvenuto" })).toBeVisible();
        });
    });
});
