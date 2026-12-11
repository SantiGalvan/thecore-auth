import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AuthPage from "./AuthPage";

// Context collaboratori mockati tramite i loro hook (seam S3); useAuthStorage legge il vero
// localStorage di jsdom (seam S4).
const fakes = vi.hoisted(() => ({
    auth: {},
    config: {},
    activeAlert: null,
}));

vi.mock("../../contexts/auth/AuthContext", () => ({
    useAuth: () => fakes.auth,
}));

vi.mock("../../contexts/config/ConfigContext", () => ({
    useConfig: () => fakes.config,
}));

vi.mock("../../contexts/alert/AlertContext", () => ({
    useAlert: () => ({ activeAlert: fakes.activeAlert }),
}));

const LOGIN_HEADING = "Login page";
const PRIVATE_HEADING = "Private page";
const WRAPPED_HEADING = "Wrapped page";

// AuthPage a guardia di una route privata, come la collegano PackageRoutes e la documentazione.
const renderPrivateRoute = ({ element = <AuthPage /> } = {}) => render(
    <MemoryRouter initialEntries={["/private"]}>
        <Routes>
            <Route path="/" element={<h1>{LOGIN_HEADING}</h1>} />
            <Route element={element}>
                <Route path="/private" element={<h1>{PRIVATE_HEADING}</h1>} />
            </Route>
        </Routes>
    </MemoryRouter>
);

const storeSessionToken = () => localStorage.setItem("accessToken", JSON.stringify("session-token")); // Un session token finto. secret-check: allow

describe("AuthPage", () => {
    beforeEach(() => {
        localStorage.clear();
        fakes.auth = { isAuthenticated: false };
        fakes.config = { autoLogin: false };
        fakes.activeAlert = vi.fn();
    });

    it("shows the private route to an authenticated user", () => {
        fakes.auth.isAuthenticated = true;
        renderPrivateRoute();

        expect(screen.getByRole("heading", { name: PRIVATE_HEADING })).toBeVisible();
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("shows nothing and stays on the route while the authentication check is pending", () => {
        fakes.auth.isAuthenticated = null;
        renderPrivateRoute();

        expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    });

    it("sends a user who is not authenticated to the login page with a danger alert", () => {
        renderPrivateRoute();

        expect(screen.getByRole("heading", { name: LOGIN_HEADING })).toBeVisible();
        expect(screen.queryByRole("heading", { name: PRIVATE_HEADING })).not.toBeInTheDocument();
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Non sei autorizzato");
    });

    it.each([
        ["autologin is configured", () => { fakes.config.autoLogin = true; }],
        ["a session token is stored", storeSessionToken],
    ])("sends a user who is not authenticated to the login page without an alert when %s", (_case, arrange) => {
        arrange();
        renderPrivateRoute();

        expect(screen.getByRole("heading", { name: LOGIN_HEADING })).toBeVisible();
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it("sends a user whose credential login ended to the login page with a danger alert when autologin is configured (#213)", () => {
        fakes.config.autoLogin = true;
        fakes.auth.isCredentialLogin = true;
        renderPrivateRoute();

        expect(screen.getByRole("heading", { name: LOGIN_HEADING })).toBeVisible();
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Non sei autorizzato");
    });

    it("shows its children, in place of the nested route, to an authenticated user (#119)", () => {
        // Intenzionale (#119): con children → AuthPage li renderizza, come in
        // <AuthPage><Dashboard /></AuthPage> del README; senza children ripiega su <Outlet />.
        fakes.auth.isAuthenticated = true;
        renderPrivateRoute({ element: <AuthPage><h1>{WRAPPED_HEADING}</h1></AuthPage> });

        expect(screen.getByRole("heading", { name: WRAPPED_HEADING })).toBeVisible();
        expect(screen.queryByRole("heading", { name: PRIVATE_HEADING })).not.toBeInTheDocument();
    });

    it("sends a user who is not authenticated to the login page without showing its children (#119)", () => {
        renderPrivateRoute({ element: <AuthPage><h1>{WRAPPED_HEADING}</h1></AuthPage> });

        expect(screen.getByRole("heading", { name: LOGIN_HEADING })).toBeVisible();
        expect(screen.queryByRole("heading", { name: WRAPPED_HEADING })).not.toBeInTheDocument();
        expect(fakes.activeAlert).toHaveBeenCalledWith("danger", "Non sei autorizzato");
    });

    it("shows nothing, not even its children, while the authentication check is pending (#119)", () => {
        fakes.auth.isAuthenticated = null;
        renderPrivateRoute({ element: <AuthPage><h1>{WRAPPED_HEADING}</h1></AuthPage> });

        expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    });
});
