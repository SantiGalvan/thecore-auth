import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Outlet } from "react-router-dom";
import PackageRoutes from "./PackageRoutes";
import { RouteProvider } from "../contexts/route/RouteContext";
import { LoadingProvider } from "../contexts/loading/LoadingContext";
import { AlertProvider } from "../contexts/alert/AlertContext";
import { ModalProvider } from "../contexts/modal/ModalContext";
import { LoginFormProvider } from "../contexts/login/LoginFormContext";
import { storeSession } from "../test/session.js";
import { ensureFavicon, ensureHostPageChrome } from "../test/hostPage.js";

// AuthContext e ConfigContext mockati tramite i loro hook (seam S3): lo stato di autenticazione è
// un input qui, il comportamento di AuthProvider è coperto dai suoi test. I provider di loading, alert, modal e
// login form sono quelli veri; nessuno di essi chiama il backend.
const fakes = vi.hoisted(() => ({ auth: {}, config: {} }));

vi.mock("../contexts/auth/useAuth.js", () => ({
    useAuth: () => fakes.auth,
}));

vi.mock("../contexts/config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));

const CONFIG = {
    firstPrivatePath: "/home/",
    defaultTitle: "Warehouse",
    routes: [
        { path: "/", title: "Login - Warehouse" },
        { path: "/home/:id", title: "Home - Warehouse" },
    ],
    alertTimeout: 10000,
    autoLogin: false,
    sileoToastEnabled: false,
};

const USER = { id: 7, email: "ada@example.it", admin: false };
const LANDING_PAGE = `${CONFIG.firstPrivatePath}${USER.id}`;
const LANDING_PAGE_HEADING = `Email: ${USER.email}`;

const PUBLIC_ROUTES = [{ path: "/about", element: <h1>About us</h1> }];
const PRIVATE_ROUTES = [{ path: "/reports", element: <h1>Reports</h1> }];

// Una host app che monta PackageRoutes con `props`, le proprie route e link per spostarsi.
const renderHostApp = ({ route = "/", props = {}, publicRoutes = PUBLIC_ROUTES, privateRoutes = PRIVATE_ROUTES } = {}) => render(
    <MemoryRouter initialEntries={[route]}>
        <LoadingProvider>
            <AlertProvider>
                <LoginFormProvider>
                    <ModalProvider>
                        <nav>
                            <Link to="/">Go to login</Link>
                            <Link to="/about">Go to about</Link>
                            <Link to="/unknown-page">Go to an unknown page</Link>
                        </nav>
                        <RouteProvider publicRoutes={publicRoutes} privateRoutes={privateRoutes}>
                            <PackageRoutes {...props} />
                        </RouteProvider>
                    </ModalProvider>
                </LoginFormProvider>
            </AlertProvider>
        </LoadingProvider>
    </MemoryRouter>
);

// Un utente autenticato, con la sessione che salva il login (la landing page legge il suo utente).
const authenticate = () => {
    fakes.auth.isAuthenticated = true;
    storeSession({ user: USER });
};

// Un provider della host app: una region con label, così un test vede quali pagine avvolge.
const regionProvider = (label) => {
    const Provider = ({ children }) => <section aria-label={label}>{children}</section>;
    return <Provider />;
};

const expectLoginPage = () => expect(screen.getByRole("button", { name: "Accedi" })).toBeVisible();

describe("PackageRoutes", () => {
    beforeEach(() => {
        ensureHostPageChrome();
        localStorage.clear();
        document.title = "";
        fakes.auth = { isAuthenticated: false, autoLoginError: null, login: vi.fn(), logout: vi.fn() };
        fakes.config = { ...CONFIG };
    });

    describe("public routes", () => {
        it("show the login page with the host app's logo at the root", () => {
            const Logo = (props) => <svg role="img" aria-label="Warehouse logo" {...props} />;
            renderHostApp({ props: { logoImg: Logo } });

            expectLoginPage();
            expect(screen.getByRole("img", { name: "Warehouse logo" })).toBeInTheDocument();
        });

        // Il logo di default è l'icona MyWarehouse del package, disegnata inline con il suo gradiente (#425).
        it("show the login page with the package's logo when the host app passes no logoImg", () => {
            const { container } = renderHostApp();

            expectLoginPage();
            const logo = container.querySelector("svg.login-logo");
            expect(logo).toHaveAttribute("viewBox", "0 0 108.413 108.413");
            expect(logo.querySelector("linearGradient#linearGradient28")).not.toBeNull();
            expect(logo.querySelector("rect")).toHaveStyle({ fill: "url(#linearGradient28)" });
        });

        it("show the login page with the visual options in loginProps (#521)", () => {
            const { container } = renderHostApp({
                props: {
                    loginProps: {
                        backgroundSrc: "/office.jpg", backgroundOpacity: 1, backgroundColor: "rgb(26, 26, 46)",
                        cardVariant: "glass", cardPosition: "right", showDivider: true, animateEntrance: true,
                    },
                },
            });

            expectLoginPage();
            const { style } = container.querySelector(".login-background");
            expect(style.backgroundImage).toBe('url("/office.jpg")');
            expect(style.backgroundColor).toBe("rgb(26, 26, 46)");
            expect(style.opacity).toBe("1");
            expect(container.querySelector(".login-card-glass.login-card-entrance")).not.toBeNull();
            expect(container.querySelector(".login-container")).toHaveClass("justify-end");
            expect(container.querySelector(".login-divider")).not.toBeNull();
        });

        it("show the login page with the logo above the form when loginProps asks for it (#521)", () => {
            const { container } = renderHostApp({ props: { loginProps: { logoPosition: "top" } } });

            expect(container.querySelector(".login-card-logo-top svg.login-logo")).not.toBeNull();
        });

        it("show the logo of logoImg, not the one in loginProps (#521)", () => {
            const logo = (name) => (props) => <svg role="img" aria-label={name} {...props} />;
            renderHostApp({ props: { logoImg: logo("Warehouse logo"), loginProps: { Logo: logo("Other logo") } } });

            expect(screen.getByRole("img", { name: "Warehouse logo" })).toBeInTheDocument();
            expect(screen.queryByRole("img", { name: "Other logo" })).not.toBeInTheDocument();
        });

        it("show the host app's autologin fallback given in loginProps (#521)", () => {
            fakes.config.autoLogin = true;
            fakes.auth.autoLoginError = { request: {} };
            renderHostApp({ props: { loginProps: { AutoLoginFallback: () => <p>Custom fallback</p> } } });

            expect(screen.getByText("Custom fallback")).toBeVisible();
        });

        it("show the host app's public routes to a user who is not authenticated", async () => {
            const user = userEvent.setup();
            renderHostApp();

            await user.click(screen.getByRole("link", { name: "Go to about" }));

            expect(screen.getByRole("heading", { name: "About us" })).toBeVisible();
        });
    });

    describe("private routes", () => {
        it("show the landing page, at the configured path with the user's id, to an authenticated user", () => {
            authenticate();
            renderHostApp({ route: LANDING_PAGE });

            expect(screen.getByRole("heading", { name: LANDING_PAGE_HEADING })).toBeVisible();
        });

        it("show the landing page at /dashboard/ with the user's id when the config sets no path", () => {
            delete fakes.config.firstPrivatePath;
            authenticate();
            renderHostApp({ route: `/dashboard/${USER.id}` });

            expect(screen.getByRole("heading", { name: LANDING_PAGE_HEADING })).toBeVisible();
        });

        it("show the host app's own landing page element", () => {
            authenticate();
            renderHostApp({ route: LANDING_PAGE, props: { firstPrivateElement: <h1>Warehouse home</h1> } });

            expect(screen.getByRole("heading", { name: "Warehouse home" })).toBeVisible();
            expect(screen.queryByRole("heading", { name: LANDING_PAGE_HEADING })).not.toBeInTheDocument();
        });

        it("show the host app's private routes to an authenticated user", () => {
            authenticate();
            renderHostApp({ route: "/reports" });

            expect(screen.getByRole("heading", { name: "Reports" })).toBeVisible();
        });

        it.each([
            ["the landing page", LANDING_PAGE],
            ["a host app private route", "/reports"],
        ])("send a user who is not authenticated from %s to the login page", (_case, route) => {
            renderHostApp({ route });

            expectLoginPage();
            expect(screen.queryByRole("heading", { name: "Reports" })).not.toBeInTheDocument();
            expect(screen.queryByRole("heading", { name: LANDING_PAGE_HEADING })).not.toBeInTheDocument();
        });

        it("are wrapped by the host app's private provider, then its custom provider", () => {
            authenticate();
            renderHostApp({
                route: "/reports",
                props: { privateProvider: regionProvider("Theme"), customProvider: regionProvider("Permissions") },
            });

            const theme = screen.getByRole("region", { name: "Theme" });
            const permissions = within(theme).getByRole("region", { name: "Permissions" });
            expect(within(permissions).getByRole("heading", { name: "Reports" })).toBeVisible();
        });

        it.each([
            ["private provider", "privateProvider"],
            ["custom provider", "customProvider"],
        ])("are wrapped by the host app's %s alone", (_case, prop) => {
            authenticate();
            renderHostApp({ route: "/reports", props: { [prop]: regionProvider("Host provider") } });

            const provider = screen.getByRole("region", { name: "Host provider" });
            expect(within(provider).getByRole("heading", { name: "Reports" })).toBeVisible();
        });

        it("keep the host app's providers off the public routes", () => {
            renderHostApp({ props: { privateProvider: regionProvider("Host provider"), customProvider: regionProvider("Host provider") } });

            expectLoginPage();
            expect(screen.queryByRole("region", { name: "Host provider" })).not.toBeInTheDocument();
        });
    });

    describe("unknown routes", () => {
        it("show the error page (#118)", async () => {
            const user = userEvent.setup();
            renderHostApp();

            await user.click(screen.getByRole("link", { name: "Go to an unknown page" }));

            expect(screen.getByRole("heading", { name: "Errore" })).toBeVisible();
            expect(screen.getByText("Pagina non trovata")).toBeVisible();
        });

        it("show the error page to an authenticated user, inside the layout", () => {
            authenticate();
            renderHostApp({ route: "/unknown-page", props: { headerComponent: <div>Warehouse header</div> } });

            expect(within(screen.getByRole("main")).getByRole("heading", { name: "Errore" })).toBeVisible();
            expect(screen.getByText("Warehouse header")).toBeVisible();
        });

        it("show the error page without a layout when the host app sets none", () => {
            renderHostApp({ route: "/unknown-page", props: { globalLayout: "none" } });

            expect(screen.getByRole("heading", { name: "Errore" })).toBeVisible();
            expect(screen.queryByRole("main")).not.toBeInTheDocument();
        });

        const HOST_CATCH_ALL = [{ path: "*", element: <h1>Host not found</h1> }];

        it.each([
            ["public", { publicRoutes: HOST_CATCH_ALL }],
            ["private", { privateRoutes: HOST_CATCH_ALL }],
        ])("show the host app's own %s catch-all route instead of the error page", (_case, hostRoutes) => {
            authenticate();
            renderHostApp({ route: "/unknown-page", ...hostRoutes });

            expect(screen.getByRole("heading", { name: "Host not found" })).toBeVisible();
            expect(screen.queryByRole("heading", { name: "Errore" })).not.toBeInTheDocument();
        });
    });

    describe("page frame", () => {
        it("sets the tab title from the config's routes as the user navigates", async () => {
            const user = userEvent.setup();
            renderHostApp();
            expect(document.title).toBe("Login - Warehouse");

            await user.click(screen.getByRole("link", { name: "Go to about" }));

            expect(document.title).toBe("Warehouse");
        });

        it("sets the favicon to the host app's icon", () => {
            const favicon = ensureFavicon();
            favicon.removeAttribute("href");
            renderHostApp({ props: { pathImg: "/assets/warehouse.svg" } });

            expect(favicon.getAttribute("href")).toBe("/assets/warehouse.svg");
        });

        // Intenzionale (#121): senza pathImg la favicon è l'icona propria del package, incorporata
        // nell'href stesso, così appare in una host app che non ha copia dei file sorgente del package.
        it("sets the favicon to the package's bundled icon by default (#121)", () => {
            const favicon = ensureFavicon();
            favicon.removeAttribute("href");
            renderHostApp();

            const SVG_DATA_URI = "data:image/svg+xml,";
            const href = favicon.getAttribute("href");
            expect(href.startsWith(SVG_DATA_URI)).toBe(true);
            const svg = decodeURIComponent(href.slice(SVG_DATA_URI.length));
            // Gli attributi root propri dell'icona MyWarehouse.
            expect(svg).toMatch(/^<svg /);
            expect(svg).toMatch(/viewBox=["']0 0 108\.413 108\.413["']/);
        });

        it("keeps the host page's favicon when the host app passes an empty pathImg", () => {
            const favicon = ensureFavicon();
            favicon.setAttribute("href", "/host-favicon.ico");
            renderHostApp({ props: { pathImg: "" } });

            expect(favicon.getAttribute("href")).toBe("/host-favicon.ico");
        });

        it("shows the login page when the host page has no favicon link (#120)", () => {
            ensureFavicon().remove();
            renderHostApp();

            expectLoginPage();
            expect(document.querySelector("link[rel='icon']")).toBeNull();
        });

        it("frames the pages with the default layout, forwarding its props", () => {
            authenticate();
            renderHostApp({ route: "/reports", props: { headerComponent: <div>Warehouse header</div> } });

            expect(within(screen.getByRole("main")).getByRole("heading", { name: "Reports" })).toBeVisible();
            expect(screen.getByText("Warehouse header")).toBeVisible();
        });

        it("frames the pages with the host app's own layout", () => {
            const layout = <div role="region" aria-label="Host layout"><Outlet /></div>;
            renderHostApp({ props: { globalLayout: layout } });

            const hostLayout = screen.getByRole("region", { name: "Host layout" });
            expect(within(hostLayout).getByRole("button", { name: "Accedi" })).toBeVisible();
            expect(screen.queryByRole("main")).not.toBeInTheDocument();
        });

        it("shows the pages without a layout when the host app sets none", () => {
            renderHostApp({ props: { globalLayout: "none", headerComponent: <div>Warehouse header</div>, showHeaderOnLogin: true } });

            expectLoginPage();
            expect(screen.queryByRole("main")).not.toBeInTheDocument();
            expect(screen.queryByText("Warehouse header")).not.toBeInTheDocument();
        });
    });
});
