import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AuthAdmin from "./AuthAdmin";

// AlertContext mockato tramite il suo hook (seam S3); useAuthStorage legge il vero localStorage
// di jsdom (seam S4).
const fakes = vi.hoisted(() => ({ activeAlert: null }));

vi.mock("../../contexts/alert/AlertContext", () => ({
    useAlert: () => ({ activeAlert: fakes.activeAlert }),
}));

const ADMIN_HEADING = "Admin area";
const DENIED_MESSAGE = "Non puoi accedere a questa pagina";

const storeUser = (user) => localStorage.setItem("user", JSON.stringify(user));

// AuthAdmin a guardia di /admin, raggiunto da `entry` (un path, o una location con state).
const renderAdminRoute = (entry = "/admin") => render(
    <MemoryRouter initialEntries={[entry]}>
        <Routes>
            <Route path="/" element={<h1>Login page</h1>} />
            <Route path="/reports" element={<h1>Reports</h1>} />
            <Route path="/admin" element={<AuthAdmin><h1>{ADMIN_HEADING}</h1></AuthAdmin>} />
        </Routes>
    </MemoryRouter>
);

describe("AuthAdmin", () => {
    beforeEach(() => {
        localStorage.clear();
        fakes.activeAlert = vi.fn();
    });

    it("shows the admin route to a user with admin rights", () => {
        storeUser({ id: 7, admin: true });
        renderAdminRoute();

        expect(screen.getByRole("heading", { name: ADMIN_HEADING })).toBeVisible();
        expect(fakes.activeAlert).not.toHaveBeenCalled();
    });

    it.each([
        ["a user without admin rights", { id: 7, admin: false }],
        ["no stored user", null],
    ])("sends %s to the login page with a warning alert", (_case, storedUser) => {
        storeUser(storedUser);
        renderAdminRoute();

        expect(screen.getByRole("heading", { name: "Login page" })).toBeVisible();
        expect(screen.queryByRole("heading", { name: ADMIN_HEADING })).not.toBeInTheDocument();
        expect(fakes.activeAlert).toHaveBeenCalledWith("warning", DENIED_MESSAGE);
    });

    it("sends a user without admin rights back to the page in the navigation state", () => {
        storeUser({ id: 7, admin: false });
        renderAdminRoute({ pathname: "/admin", state: { from: "/reports" } });

        expect(screen.getByRole("heading", { name: "Reports" })).toBeVisible();
        expect(fakes.activeAlert).toHaveBeenCalledWith("warning", DENIED_MESSAGE);
    });
});
