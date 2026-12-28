import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Login from "./Login";
import SmartLogin from "./SmartLogin";
import { CREDENTIALS, renderLoginPage, typeCredentials } from "../../test/loginPage.jsx";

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

const renderSmartLogin = ({ props = {}, ...options } = {}) => renderLoginPage(<SmartLogin {...props} />, options);

// L'HTML di una pagina, per confrontare SmartLogin con Login.
const htmlOf = (page) => {
    const { container, unmount } = renderLoginPage(page);
    const html = container.innerHTML;
    unmount();
    return html;
};

const queryShowPassword = () => screen.queryByRole("button", { name: "Mostra password" });

// Il comportamento della pagina è coperto da Login.test.jsx: qui si verifica solo ciò che l'adapter traduce.
describe("SmartLogin", () => {
    beforeEach(() => {
        localStorage.clear();
        fakes.config = { firstPrivatePath: "/dashboard/", autoLogin: false };
        fakes.auth = { login: vi.fn().mockResolvedValue(false), autoLoginError: null, retryAutoLogin: vi.fn() };
        // Il componente è deprecato (#522): silenzia il suo warning in tutti i test.
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("logs the user in with the credentials typed", async () => {
        const user = userEvent.setup();
        renderSmartLogin();
        await typeCredentials(user);

        await user.click(screen.getByRole("button", { name: "Accedi" }));

        expect(fakes.auth.login).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: "submit" }), CREDENTIALS);
    });

    describe("translation of the props to Login", () => {
        it.each([
            ["the defaults", {}, {}],
            ["the props with the same name",
                { backgroundSrc: "/office.jpg", cardPosition: "right", logoPosition: "top" },
                { backgroundSrc: "/office.jpg", cardPosition: "right", logoPosition: "top" }],
            ["overlayOpacity and overlayColor",
                { overlayOpacity: 0.8, overlayColor: "rgb(26, 26, 46)" },
                { backgroundOpacity: 0.8, backgroundColor: "rgb(26, 26, 46)" }],
            ["the glass card", { cardVariant: "glass" }, { cardVariant: "glass" }],
            ["the minimal card, now solid", { cardVariant: "minimal" }, { cardVariant: "solid" }],
            ["animateEntrance off", { animateEntrance: false }, { animateEntrance: false }],
        ])("shows the page Login shows for %s", (_case, smartLoginProps, loginProps) => {
            expect(htmlOf(<SmartLogin Logo={Logo} {...smartLoginProps} />))
                .toBe(htmlOf(<Login Logo={Logo} showDivider animateEntrance {...loginProps} />));
        });
    });

    describe("show-password control", () => {
        beforeEach(() => {
            fakes.config.accessibleLogin = true;
            fakes.config.passwordReveal = "toggle";
        });

        it.each([undefined, true])("follows accessibleLogin and passwordReveal with showPasswordToggle %s", (showPasswordToggle) => {
            const { unmount } = renderSmartLogin({ props: { showPasswordToggle } });
            expect(queryShowPassword()).toBeVisible();
            unmount();

            fakes.config.passwordReveal = "never";
            const { unmount: unmountNever } = renderSmartLogin({ props: { showPasswordToggle } });
            expect(queryShowPassword()).not.toBeInTheDocument();
            unmountNever();

            fakes.config = { ...fakes.config, accessibleLogin: false, passwordReveal: "toggle" };
            renderSmartLogin({ props: { showPasswordToggle } });
            expect(queryShowPassword()).not.toBeInTheDocument();
        });

        it.each(["toggle", "timed", undefined])("does not exist with showPasswordToggle off, with passwordReveal %s", (passwordReveal) => {
            fakes.config.passwordReveal = passwordReveal;
            renderSmartLogin({ props: { showPasswordToggle: false } });

            expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
            expect(queryShowPassword()).not.toBeInTheDocument();
            // Il resto del login accessibile non cambia.
            expect(document.documentElement).toHaveAttribute("data-accessible-login");
        });

        it("cannot be removed with showPasswordToggle on Login, which does not have the prop", () => {
            renderLoginPage(<Login showPasswordToggle={false} />);

            expect(queryShowPassword()).toBeVisible();
        });
    });

    describe("autologin", () => {
        beforeEach(() => {
            fakes.config.autoLogin = true;
        });

        it("waits for autologin without showing the form", () => {
            renderSmartLogin();

            expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
        });

        it("shows the default autologin fallback, with its retry, when autologin fails", async () => {
            fakes.auth.autoLoginError = { request: {} };
            const user = userEvent.setup();
            renderSmartLogin();

            expect(screen.getByText("Impossibile raggiungere il server.")).toBeVisible();
            expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
            await user.click(screen.getByRole("button", { name: "Riprova" }));
            expect(fakes.auth.retryAutoLogin).toHaveBeenCalledOnce();
        });

        it("shows the form and the autologin retry with a credential login fallback", async () => {
            fakes.config.autoLoginCredentialFallback = true;
            fakes.auth.autoLoginError = { request: {} };
            const user = userEvent.setup();
            renderSmartLogin();

            expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();
            await user.click(screen.getByRole("button", { name: "Riprova accesso automatico" }));
            expect(fakes.auth.retryAutoLogin).toHaveBeenCalledOnce();
        });
    });

    // Deprecazione (ADR 0018, punto 7): un solo warning per caricamento pagina. Ogni test carica un modulo
    // nuovo, come farebbe una pagina appena aperta, e con esso il provider che ne condivide i context.
    describe("deprecation", () => {
        const DEPRECATION = expect.stringMatching(/SmartLogin.*deprecat.*Login.*1\.0\.0/);

        const loadFreshPage = async () => {
            vi.resetModules();
            const { default: FreshSmartLogin } = await import("./SmartLogin");
            const { renderLoginPage: freshRender } = await import("../../test/loginPage.jsx");
            return () => freshRender(<FreshSmartLogin />);
        };

        it("warns once per page load, naming Login and 1.0.0, however many times it mounts", async () => {
            const renderFresh = await loadFreshPage();

            renderFresh().unmount();
            renderFresh();

            expect(console.warn.mock.calls).toEqual([[DEPRECATION]]);
        });

        it("does not warn a host app that imports the package without using it", async () => {
            vi.resetModules();
            await import("../../index.js");
            const { default: FreshLogin } = await import("./Login");
            const { renderLoginPage: freshRender } = await import("../../test/loginPage.jsx");
            freshRender(<FreshLogin />);

            expect(console.warn).not.toHaveBeenCalled();
        });
    });
});
