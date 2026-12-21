import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import AppHeader from "./AppHeader";
import { ensureTailwindHidden } from "../../test/hostPage.js";

// Context di auth, alert, config e loading mockati tramite i loro hook (seam S3).
const fakes = vi.hoisted(() => ({
    logout: null,
    isCredentialLogin: false,
    activeAlert: null,
    config: {},
    isLoading: false,
}));

vi.mock("../../contexts/auth/useAuth.js", () => ({
    useAuth: () => ({ logout: fakes.logout, isCredentialLogin: fakes.isCredentialLogin }),
}));
vi.mock("../../contexts/alert/useAlert.js", () => ({
    useAlert: () => ({ activeAlert: fakes.activeAlert }),
}));
vi.mock("../../contexts/config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));
vi.mock("../../contexts/loading/useLoading.js", () => ({
    useLoading: () => ({ isLoading: fakes.isLoading }),
}));

const logoutButton = (name = "Logout") => screen.queryByRole("button", { name });
const backButton = (name = "Indietro") => screen.queryByRole("button", { name });

const renderAppHeader = ({ props = {}, route = "/settings", history } = {}) => render(
    <MemoryRouter initialEntries={history ?? [route]} initialIndex={history ? history.length - 1 : 0}>
        <AppHeader {...props} />
        <Routes>
            <Route path="/home" element={<h1>Home page</h1>} />
            <Route path="/settings" element={<h1>Settings page</h1>} />
            <Route path="/reader" element={<><h1>Reader page</h1><Link to="/settings">Settings</Link></>} />
        </Routes>
    </MemoryRouter>
);

describe("AppHeader", () => {
    beforeAll(ensureTailwindHidden);

    beforeEach(() => {
        fakes.logout = vi.fn();
        fakes.isCredentialLogin = false;
        fakes.activeAlert = vi.fn();
        fakes.isLoading = false;
        fakes.config = {
            autoLogin: false,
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
            renderAppHeader({ props: { Logo, logo: "/assets/other.png" } });

            expect(screen.getByRole("img", { name: "Company logo" })).toBeVisible();
            expect(screen.queryByRole("img", { name: "Logo" })).not.toBeInTheDocument();
        });

        it("shows the logo image the host app passes as a URL", () => {
            renderAppHeader({ props: { logo: "/assets/company.png" } });

            expect(screen.getByRole("img", { name: "Logo" })).toHaveAttribute("src", "/assets/company.png");
        });

        it("shows no logo when the host app passes none", () => {
            renderAppHeader();

            expect(screen.queryByRole("img")).not.toBeInTheDocument();
            expect(screen.getByRole("banner")).not.toHaveTextContent("MyTrack");
        });
    });

    describe("page title", () => {
        it("shows the title the host app passes", () => {
            renderAppHeader({ props: { title: "Magazzino" } });

            expect(screen.getByRole("banner")).toHaveTextContent("Magazzino");
            expect(screen.getByRole("banner")).not.toHaveTextContent("Impostazioni");
        });

        it("falls back to the title of the configured route the user is on", () => {
            renderAppHeader({ route: "/settings" });

            expect(screen.getByRole("banner")).toHaveTextContent("Impostazioni");
        });

        it("falls back to the landing page title on a route that is not configured", () => {
            renderAppHeader({ route: "/home" });

            expect(screen.getByRole("banner")).toHaveTextContent("Dashboard");
        });

        it("follows the user to another page", async () => {
            const user = userEvent.setup();
            renderAppHeader({ route: "/reader" });
            expect(screen.getByRole("banner")).toHaveTextContent("Lettore");

            await user.click(screen.getByRole("link", { name: "Settings" }));

            expect(screen.getByRole("banner")).toHaveTextContent("Impostazioni");
        });
    });

    describe("buttons", () => {
        it("shows no button unless the host app asks for one", () => {
            renderAppHeader();

            expect(screen.queryByRole("button")).not.toBeInTheDocument();
        });

        it("shows the logout and back buttons the host app asks for", () => {
            renderAppHeader({ props: { showLogout: true, showBack: true } });

            expect(logoutButton()).toBeVisible();
            expect(backButton()).toBeVisible();
        });

        it("logs the user out and tells them so", async () => {
            const user = userEvent.setup();
            renderAppHeader({ props: { showLogout: true } });

            await user.click(logoutButton());

            expect(fakes.logout).toHaveBeenCalledOnce();
            expect(fakes.activeAlert).toHaveBeenCalledWith("info", "Hai effettuato il logout");
        });

        it("takes the user back to the previous page", async () => {
            const user = userEvent.setup();
            renderAppHeader({ props: { showBack: true }, history: ["/home", "/settings"] });
            expect(screen.getByRole("heading", { name: "Settings page" })).toBeVisible();

            await user.click(backButton());

            expect(screen.getByRole("heading", { name: "Home page" })).toBeVisible();
        });

        it("uses the texts the host app passes", async () => {
            const user = userEvent.setup();
            renderAppHeader({
                props: {
                    showLogout: true,
                    showBack: true,
                    logoutMessage: "You signed out",
                    logoutLabel: "Sign out",
                    backLabel: "Back",
                },
            });

            expect(backButton("Back")).toBeVisible();
            await user.click(logoutButton("Sign out"));

            expect(fakes.activeAlert).toHaveBeenCalledWith("info", "You signed out");
        });
    });

    describe("in a backend token session", () => {
        beforeEach(() => {
            fakes.config.autoLogin = true;
        });

        it("never shows the logout button, even when the host app asks for it", () => {
            renderAppHeader({ props: { showLogout: true, showBack: true } });

            expect(logoutButton()).toBeNull();
            expect(backButton()).toBeVisible();
        });

        it("shows the logout button the host app asks for after a credential login (#213)", () => {
            fakes.isCredentialLogin = true;
            renderAppHeader({ props: { showLogout: true } });

            expect(logoutButton()).toBeVisible();
        });
    });

    it("is hidden while the app is loading", () => {
        fakes.isLoading = true;
        renderAppHeader();

        expect(screen.getByRole("banner", { hidden: true })).not.toBeVisible();
    });

    it("is visible when the app is not loading", () => {
        renderAppHeader();

        expect(screen.getByRole("banner")).toBeVisible();
    });
});
