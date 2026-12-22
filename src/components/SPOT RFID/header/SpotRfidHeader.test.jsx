import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import Header from "./SpotRfidHeader";
import { ensureTailwindHidden } from "../../../test/hostPage.js";

// Context di auth, alert, config e loading mockati tramite i loro hook (seam S3).
const fakes = vi.hoisted(() => ({
    logout: null,
    isCredentialLogin: false,
    activeAlert: null,
    config: {},
    isLoading: false,
}));

vi.mock("../../../contexts/auth/useAuth.js", () => ({
    useAuth: () => ({ logout: fakes.logout, isCredentialLogin: fakes.isCredentialLogin }),
}));
vi.mock("../../../contexts/alert/useAlert.js", () => ({
    useAlert: () => ({ activeAlert: fakes.activeAlert }),
}));
vi.mock("../../../contexts/config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));
vi.mock("../../../contexts/loading/useLoading.js", () => ({
    useLoading: () => ({ isLoading: fakes.isLoading }),
}));

const logoutButton = () => screen.queryByRole("button", { name: "Logout" });
const backButton = () => screen.queryByRole("button", { name: "Indietro" });

const renderHeader = ({ props = {}, route = "/home/7", history } = {}) => render(
    <MemoryRouter initialEntries={history ?? [route]} initialIndex={history ? history.length - 1 : 0}>
        <Header {...props} />
        <Routes>
            <Route path="/home/:id" element={<h1>Home page</h1>} />
            <Route path="/settings" element={<h1>Settings page</h1>} />
            <Route path="/reader" element={<><h1>Reader page</h1><Link to="/settings">Settings</Link></>} />
        </Routes>
    </MemoryRouter>
);

describe("SPOT RFID Header", () => {
    beforeAll(ensureTailwindHidden);

    beforeEach(() => {
        fakes.logout = vi.fn();
        fakes.isCredentialLogin = false;
        fakes.activeAlert = vi.fn();
        fakes.isLoading = false;
        fakes.config = {
            autoLogin: false,
            showHeaderButton: true,
            firstPrivateTitle: "Dashboard",
            configRoutes: [
                { path: "/settings", title: "Impostazioni" },
                { path: "/reader", title: "Lettore" },
            ],
        };
    });

    describe("logo", () => {
        it("shows the logo component the host app passes", () => {
            const Logo = (props) => <svg role="img" aria-label="Company logo" {...props} />;
            renderHeader({ props: { Logo, logo: "/assets/other.png" } });

            expect(screen.getByRole("img", { name: "Company logo" })).toBeVisible();
            expect(screen.queryByRole("img", { name: "Logo" })).not.toBeInTheDocument();
        });

        it("shows the logo image the host app passes as a URL", () => {
            renderHeader({ props: { logo: "/assets/company.png" } });

            expect(screen.getByRole("img", { name: "Logo" })).toHaveAttribute("src", "/assets/company.png");
        });

        it("shows the image URL when the Logo passed is not a component", () => {
            renderHeader({ props: { Logo: "/assets/not-a-component.svg", logo: "/assets/company.png" } });

            expect(screen.getByRole("img", { name: "Logo" })).toHaveAttribute("src", "/assets/company.png");
        });

        it("shows the default MyTrack logo, named MyTrack, when the host app passes none (#161)", () => {
            renderHeader();

            const logo = screen.getByRole("img", { name: "MyTrack" });
            expect(logo.tagName).toBe("svg");
            expect(screen.getByRole("banner")).toContainElement(logo);
        });
    });

    describe("page title", () => {
        it("shows the title of the configured route the user is on", () => {
            renderHeader({ route: "/settings" });

            expect(screen.getByRole("banner")).toHaveTextContent("Impostazioni");
        });

        it("shows the landing page title on a route that is not configured", () => {
            renderHeader({ route: "/home/7" });

            expect(screen.getByRole("banner")).toHaveTextContent("Dashboard");
        });

        it("follows the user to another page", async () => {
            const user = userEvent.setup();
            renderHeader({ route: "/reader" });
            expect(screen.getByRole("banner")).toHaveTextContent("Lettore");

            await user.click(screen.getByRole("link", { name: "Settings" }));

            expect(screen.getByRole("banner")).toHaveTextContent("Impostazioni");
        });
    });

    describe("on the home route", () => {
        it("logs the user out and tells them so", async () => {
            const user = userEvent.setup();
            renderHeader({ route: "/home/7" });

            await user.click(logoutButton());

            expect(fakes.logout).toHaveBeenCalledOnce();
            expect(fakes.activeAlert).toHaveBeenCalledWith("info", "Hai effettuato il logout");
        });

        it("names the logout button Logout (#161)", () => {
            renderHeader({ route: "/home/7" });

            expect(screen.getByRole("button", { name: "Logout" })).toBeVisible();
        });

        it("has no back button", () => {
            renderHeader({ route: "/home/7" });

            expect(backButton()).toBeNull();
        });

        it("has no logout button with autologin", () => {
            fakes.config.autoLogin = true;
            renderHeader({ route: "/home/7" });

            expect(logoutButton()).toBeNull();
            expect(screen.queryByRole("button")).not.toBeInTheDocument();
        });

        it("has a logout button for a credential login with autologin (#213)", () => {
            fakes.config.autoLogin = true;
            fakes.isCredentialLogin = true;
            renderHeader({ route: "/home/7" });

            expect(logoutButton()).toBeVisible();
        });
    });

    describe("away from the home route", () => {
        it("takes the user back to the previous page", async () => {
            const user = userEvent.setup();
            renderHeader({ history: ["/home/7", "/settings"] });
            expect(screen.getByRole("heading", { name: "Settings page" })).toBeVisible();

            await user.click(backButton());

            expect(screen.getByRole("heading", { name: "Home page" })).toBeVisible();
        });

        it("names the back button Indietro (#161)", () => {
            renderHeader({ route: "/settings" });

            expect(screen.getByRole("button", { name: "Indietro" })).toBeVisible();
        });

        it("has no logout button", () => {
            renderHeader({ route: "/settings" });

            expect(logoutButton()).toBeNull();
        });

        it("has no back button when the host app turns it off", () => {
            fakes.config.showHeaderButton = false;
            renderHeader({ route: "/settings" });

            expect(screen.queryByRole("button")).not.toBeInTheDocument();
        });
    });

    it("is hidden while the app is loading", () => {
        fakes.isLoading = true;
        renderHeader();

        expect(screen.getByRole("banner", { hidden: true })).not.toBeVisible();
    });

    it("is visible when the app is not loading", () => {
        renderHeader();

        expect(screen.getByRole("banner")).toBeVisible();
    });
});

describe("SPOT RFID Header deprecation (#457)", () => {
    beforeEach(() => {
        fakes.logout = vi.fn();
        fakes.isCredentialLogin = false;
        fakes.activeAlert = vi.fn();
        fakes.isLoading = false;
        fakes.config = { autoLogin: false, showHeaderButton: true, firstPrivateTitle: "Dashboard", configRoutes: [] };
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    const deprecationWarnings = () => console.warn.mock.calls.filter(([first]) => /Header/.test(first));

    // Il warning esce una volta per caricamento pagina: ogni test carica un modulo nuovo,
    // come farebbe una pagina appena aperta.
    const loadFreshHeader = async () => {
        vi.resetModules();
        return (await import("./SpotRfidHeader")).default;
    };

    it("warns once per page load, naming AppHeader and 1.0.0, however many times it renders", async () => {
        const FreshHeader = await loadFreshHeader();

        const { unmount } = render(<MemoryRouter initialEntries={["/home/7"]}><FreshHeader /></MemoryRouter>);
        unmount();
        render(<MemoryRouter initialEntries={["/settings"]}><FreshHeader /></MemoryRouter>);

        expect(deprecationWarnings()).toEqual([[expect.stringMatching(/Header.*deprecat.*AppHeader.*1\.0\.0/)]]);
    });

    it("warns again on a new page load", async () => {
        const FirstLoad = await loadFreshHeader();
        render(<MemoryRouter><FirstLoad /></MemoryRouter>);
        const SecondLoad = await loadFreshHeader();
        render(<MemoryRouter><SecondLoad /></MemoryRouter>);

        expect(deprecationWarnings()).toHaveLength(2);
    });

    it("still renders as before", async () => {
        const FreshHeader = await loadFreshHeader();

        render(<MemoryRouter initialEntries={["/home/7"]}><FreshHeader /></MemoryRouter>);

        expect(screen.getByRole("img", { name: "MyTrack" })).toBeVisible();
        expect(screen.getByRole("button", { name: "Logout" })).toBeVisible();
    });
});
