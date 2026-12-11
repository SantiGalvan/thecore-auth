import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginForm from "./LoginForm";
import { CREDENTIALS, renderInLoginForm, typeCredentials } from "../../test/loginPage.jsx";

// Collaboratori del vero LoginFormProvider, mockati tramite i loro hook (seam S3).
const fakes = vi.hoisted(() => ({
    config: {},
    login: vi.fn(),
}));

vi.mock("../../contexts/auth/AuthContext.jsx", () => ({
    useAuth: () => ({ login: fakes.login }),
}));

vi.mock("../../contexts/config/ConfigContext.jsx", () => ({
    useConfig: () => fakes.config,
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
});
