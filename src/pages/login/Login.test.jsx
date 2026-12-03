import { describe, it, expect, vi, beforeEach } from "vitest";
import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Login from "./Login";
import { LoginFormProvider, useLoginForm } from "../../contexts/login/LoginFormContext";

// Collaborator contexts mocked through their hooks (seam S3); LoginFormProvider is the real one.
const fakes = vi.hoisted(() => ({
    config: {},
    auth: {},
}));

vi.mock("../../contexts/auth/AuthContext.jsx", () => ({
    useAuth: () => fakes.auth,
}));

vi.mock("../../contexts/config/ConfigContext.jsx", () => ({
    useConfig: () => fakes.config,
}));

vi.mock("../../contexts/loading/LoadingContext.jsx", () => ({
    useLoading: () => ({ loadingProps: {}, loadingComponent: null }),
}));

const USER = { id: 7, email: "ada@example.it" };
const LANDING_PAGE_HEADING = "Landing page";

const Logo = (props) => <svg role="img" aria-label="Company logo" {...props} />;

// A host app customizing the login page through useLoginForm.
const HostCustomization = ({ customize }) => {
    const loginForm = useLoginForm();
    useEffect(() => {
        customize(loginForm);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
};

const renderLogin = ({ props = {}, customize } = {}) => render(
    <MemoryRouter initialEntries={["/"]}>
        <LoginFormProvider>
            {customize && <HostCustomization customize={customize} />}
            <Routes>
                <Route path="/" element={<Login {...props} />} />
                <Route path="/dashboard/:id" element={<h1>{LANDING_PAGE_HEADING}</h1>} />
            </Routes>
        </LoginFormProvider>
    </MemoryRouter>
);

const storeSession = ({ token = "session-token", user = USER } = {}) => { // A fake session token. secret-check: allow
    localStorage.setItem("accessToken", JSON.stringify(token));
    localStorage.setItem("user", JSON.stringify(user));
};

const versionBadge = () => document.querySelector("#login-page > .absolute");

describe("Login", () => {
    beforeEach(() => {
        localStorage.clear();
        fakes.config = { firstPrivatePath: "/dashboard/", autoLogin: false };
        fakes.auth = { login: vi.fn(), autoLoginError: null };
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

        expect(screen.getByRole("img", { name: "Company logo" })).toHaveClass("login-logo");
    });

    it("does not show a logo set with setLogoImg", async () => {
        // Current behavior, intent unclear: #108 (the docs say LogoImg is rendered).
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
            renderLogin();

            expect(versionBadge()).toBeNull();
        });
    });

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

        it("ignores an autologin error when autologin is off", () => {
            fakes.config.autoLogin = false;
            fakes.auth.autoLoginError = { request: {} };
            renderLogin();

            expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
            expect(screen.queryByText("Impossibile raggiungere il server.")).not.toBeInTheDocument();
        });
    });
});
