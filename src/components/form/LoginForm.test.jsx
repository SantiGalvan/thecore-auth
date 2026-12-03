import { describe, it, expect, vi, beforeEach } from "vitest";
import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginForm from "./LoginForm";
import { LoginFormProvider, useLoginForm } from "../../contexts/login/LoginFormContext";

// Collaborators of the real LoginFormProvider, mocked through their hooks (seam S3).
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

const CREDENTIALS = { email: "ada@example.it", password: "correct-horse" }; // Fake test credentials. secret-check: allow

// A host app customizing the login form through useLoginForm, as the docs show.
const HostCustomization = ({ customize }) => {
    const loginForm = useLoginForm();
    useEffect(() => {
        customize(loginForm);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
};

const renderLoginForm = ({ customize } = {}) => render(
    <LoginFormProvider>
        {customize && <HostCustomization customize={customize} />}
        <LoginForm />
    </LoginFormProvider>
);

const typeCredentials = async (user) => {
    await user.type(screen.getByLabelText("Email"), CREDENTIALS.email);
    await user.type(screen.getByLabelText("Password"), CREDENTIALS.password);
};

describe("LoginForm", () => {
    beforeEach(() => {
        fakes.config = { clearLoginFormOnError: false };
        fakes.login.mockReset();
        // The real login stops the browser from submitting the form.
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

    it("keeps the credentials typed after a login when clearLoginFormOnError is off", async () => {
        const user = userEvent.setup();
        renderLoginForm();
        await typeCredentials(user);

        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(screen.getByLabelText("Email")).toHaveValue(CREDENTIALS.email);
        expect(screen.getByLabelText("Password")).toHaveValue(CREDENTIALS.password);
    });

    it("empties the fields after a login when clearLoginFormOnError is on", async () => {
        fakes.config = { clearLoginFormOnError: true };
        const user = userEvent.setup();
        renderLoginForm();
        await typeCredentials(user);

        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(screen.getByLabelText("Email")).toHaveValue("");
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
            containerPassword: "my-password", // A class name. secret-check: allow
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
