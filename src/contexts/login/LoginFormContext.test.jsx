import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { LoginFormProvider } from "./LoginFormContext";
import { useLoginForm } from "./useLoginForm.js";
import { CREDENTIALS } from "../../test/loginPage.jsx";

// Collaboratori mockati tramite i loro hook (seam S3).
const fakes = vi.hoisted(() => ({
    config: {},
    login: vi.fn(),
}));

vi.mock("../auth/useAuth.js", () => ({
    useAuth: () => ({ login: fakes.login }),
}));

vi.mock("../config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));


const renderUseLoginForm = () => renderHook(() => useLoginForm(), { wrapper: LoginFormProvider });

const fillCredentials = (result) => act(() => {
    result.current.changeData("email", CREDENTIALS.email);
    result.current.changeData("password", CREDENTIALS.password);
});

const submitEvent = () => ({ preventDefault: vi.fn() });

describe("LoginFormProvider / useLoginForm", () => {
    beforeEach(() => {
        fakes.config = { clearLoginFormOnError: false };
        fakes.login.mockReset();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("starts with the default login form copy and empty fields", () => {
        const { result } = renderUseLoginForm();

        expect(result.current).toMatchObject({
            title: "Accedi",
            label: "Email",
            type: "email",
            placeholder: "example@example.it",
            buttonText: "Accedi",
            formData: { email: "", password: "" },
            overrideStyle: {},
            customVersion: null,
        });
        expect(result.current.LogoImg).toBeUndefined();
        expect(result.current.styleCardForm).toBeUndefined();
        expect(result.current.styleContainerLogo).toBeUndefined();
        expect(result.current.styleLogo).toBeUndefined();
    });

    it("lets the host app customize the login form", () => {
        const Logo = () => null;
        const { result } = renderUseLoginForm();

        act(() => {
            result.current.setTitle("Sign in");
            result.current.setLabel("Username");
            result.current.setType("text");
            result.current.setPlaceholder("your.username");
            result.current.setButtonText("Log in");
            result.current.setLogoImg(() => Logo);
            result.current.setStyleCardForm("card");
            result.current.setStyleContainerLogo("logo-box");
            result.current.setStyleLogo("logo");
            result.current.setOverrideStyle({ form: "my-form" });
            result.current.setCustomVersion("v9");
        });

        expect(result.current).toMatchObject({
            title: "Sign in",
            label: "Username",
            type: "text",
            placeholder: "your.username",
            buttonText: "Log in",
            LogoImg: Logo,
            styleCardForm: "card",
            styleContainerLogo: "logo-box",
            styleLogo: "logo",
            overrideStyle: { form: "my-form" },
            customVersion: "v9",
        });
    });

    it("starts with the customizations passed as provider props (#108)", () => {
        const wrapper = ({ children }) => (
            <LoginFormProvider
                title="Sign in"
                label="Username"
                type="text"
                placeholder="your.username"
                buttonText="Log in"
                styleCardForm="card"
                styleContainerLogo="logo-box"
                styleLogo="logo"
                overrideStyle={{ form: "my-form" }}
                customVersion="v9"
            >
                {children}
            </LoginFormProvider>
        );

        const { result } = renderHook(() => useLoginForm(), { wrapper });

        expect(result.current).toMatchObject({
            title: "Sign in",
            label: "Username",
            type: "text",
            placeholder: "your.username",
            buttonText: "Log in",
            styleCardForm: "card",
            styleContainerLogo: "logo-box",
            styleLogo: "logo",
            overrideStyle: { form: "my-form" },
            customVersion: "v9",
        });
    });

    it("lets a setter replace a customization passed as a provider prop (#108)", () => {
        const wrapper = ({ children }) => <LoginFormProvider title="Sign in">{children}</LoginFormProvider>;
        const { result } = renderHook(() => useLoginForm(), { wrapper });

        act(() => result.current.setTitle("Welcome"));

        expect(result.current.title).toBe("Welcome");
    });

    it("does not take LogoImg as a provider prop (#108: the page Logo prop shows the logo)", () => {
        const Logo = () => null;
        const wrapper = ({ children }) => <LoginFormProvider LogoImg={Logo}>{children}</LoginFormProvider>;

        const { result } = renderHook(() => useLoginForm(), { wrapper });

        expect(result.current.LogoImg).toBeUndefined();
    });

    it("keeps the values the user types in the fields", () => {
        const { result } = renderUseLoginForm();

        fillCredentials(result);

        expect(result.current.formData).toEqual(CREDENTIALS);
    });

    it("lets the host app replace the field values", () => {
        const { result } = renderUseLoginForm();

        act(() => result.current.setFormData(CREDENTIALS));

        expect(result.current.formData).toEqual(CREDENTIALS);
    });

    it("logs in with the submitted form and the values typed", async () => {
        const { result } = renderUseLoginForm();
        fillCredentials(result);
        const event = submitEvent();

        await act(() => result.current.handleLogin(event));

        expect(fakes.login).toHaveBeenCalledExactlyOnceWith(event, CREDENTIALS);
    });

    it("keeps the fields while the login is pending, even when clearLoginFormOnError is on", () => {
        // Intenzionale (#109): il form si svuota solo quando l'esito del login è noto.
        fakes.config = { clearLoginFormOnError: true };
        fakes.login.mockReturnValue(new Promise(() => {}));
        const { result } = renderUseLoginForm();
        fillCredentials(result);

        act(() => { result.current.handleLogin(submitEvent()); });

        expect(result.current.formData).toEqual(CREDENTIALS);
    });

    it("keeps the fields after a failed login when clearLoginFormOnError is off", async () => {
        fakes.login.mockResolvedValue(false);
        const { result } = renderUseLoginForm();
        fillCredentials(result);

        await act(() => result.current.handleLogin(submitEvent()));

        expect(result.current.formData).toEqual(CREDENTIALS);
    });

    it("clears both fields after a failed login when clearLoginFormOnError is on", async () => {
        // Intenzionale (#109): un login fallito svuota entrambi i campi quando la host app lo chiede.
        fakes.config = { clearLoginFormOnError: true };
        fakes.login.mockResolvedValue(false);
        const { result } = renderUseLoginForm();
        fillCredentials(result);

        await act(() => result.current.handleLogin(submitEvent()));

        expect(result.current.formData).toEqual({ email: "", password: "" });
    });

    it.each([false, true])("clears only the password after a successful login (clearLoginFormOnError: %s)", async (clearLoginFormOnError) => {
        // Intenzionale (#109): nessuna password resta nel form una volta che l'utente è autenticato.
        fakes.config = { clearLoginFormOnError };
        fakes.login.mockResolvedValue(true);
        const { result } = renderUseLoginForm();
        fillCredentials(result);

        await act(() => result.current.handleLogin(submitEvent()));

        expect(result.current.formData).toEqual({ email: CREDENTIALS.email, password: "" });
    });

    it.each([true, false])("tells the caller of handleLogin the login outcome (%s)", async (isLoggedIn) => {
        fakes.login.mockResolvedValue(isLoggedIn);
        const { result } = renderUseLoginForm();

        await act(async () => expect(await result.current.handleLogin(submitEvent())).toBe(isLoggedIn));
    });

    it("throws outside a LoginFormProvider", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(() => renderHook(() => useLoginForm())).toThrow("Non puoi modificare La login");
    });
});
