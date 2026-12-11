import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter } from "react-router-dom";
import { UsePageTitle } from "./UsePageTitle";

const ROUTES = [
    { path: "/", title: "Login - Warehouse" },
    { path: "/dashboard/:id", title: "Dashboard - Warehouse" },
    { path: "/reports", title: "Reports - Warehouse" },
    { path: "/reports", title: "Second reports entry" },
];

// Un frame di pagina di una host app che chiama l'hook, con link per spostarsi tra le pagine.
const PageFrame = ({ args }) => {
    UsePageTitle(...args);
    return (
        <nav>
            <Link to="/">Login</Link>
            <Link to="/dashboard/7">Dashboard</Link>
            <Link to="/reports">Reports</Link>
            <Link to="/unknown">Unknown</Link>
        </nav>
    );
};

const renderAt = (route, args = [ROUTES, "Warehouse"]) => render(
    <MemoryRouter initialEntries={[route]}>
        <PageFrame args={args} />
    </MemoryRouter>
);

describe("UsePageTitle", () => {
    beforeEach(() => {
        document.title = "";
    });

    it("sets the tab title of the route the user is on", () => {
        renderAt("/");

        expect(document.title).toBe("Login - Warehouse");
    });

    it("matches routes with dynamic segments, such as the landing page with the user's id", () => {
        renderAt("/dashboard/7");

        expect(document.title).toBe("Dashboard - Warehouse");
    });

    it("uses the first matching route", () => {
        renderAt("/reports");

        expect(document.title).toBe("Reports - Warehouse");
    });

    it("uses the default title on a route the list does not contain", () => {
        renderAt("/unknown");

        expect(document.title).toBe("Warehouse");
    });

    it("matches whole paths only", () => {
        renderAt("/dashboard/7/details");

        expect(document.title).toBe("Warehouse");
    });

    it("falls back to SPOT when the host app gives no routes and no default title", () => {
        renderAt("/", []);

        expect(document.title).toBe("SPOT");
    });

    it("updates the tab title as the user navigates", async () => {
        const user = userEvent.setup();
        renderAt("/");

        await user.click(screen.getByRole("link", { name: "Dashboard" }));
        expect(document.title).toBe("Dashboard - Warehouse");

        await user.click(screen.getByRole("link", { name: "Unknown" }));
        expect(document.title).toBe("Warehouse");

        await user.click(screen.getByRole("link", { name: "Login" }));
        expect(document.title).toBe("Login - Warehouse");
    });
});
