import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { sileo, Toaster } from "sileo";
import { AxiosError } from "axios";
import Dashboard from "./Dashboard";
import { USER, storeSession } from "../../test/loginPage.jsx";
import { stubResizeObserver } from "../../test/hostPage.js";
import { spyConsoleOutput } from "../../test/console.js";

// Context collaboratori mockati tramite i loro hook (seam S3). L'istanza axios arriva da
// createAxiosInstances di useAuth, quindi l'istanza finta viene fornita lì. La sessione è il
// vero useAuthStorage che legge localStorage; i toast sono il vero toaster Sileo.
const fakes = vi.hoisted(() => ({ auth: {}, alert: {}, loading: {} }));

vi.mock("../../contexts/auth/AuthContext.jsx", () => ({ useAuth: () => fakes.auth }));
vi.mock("../../contexts/config/ConfigContext.jsx", () => ({ useConfig: () => ({ usersEndpoint: "/api/v2/users" }) }));
vi.mock("../../contexts/loading/LoadingContext.jsx", () => ({ useLoading: () => fakes.loading }));
vi.mock("../../contexts/alert/AlertContext.jsx", () => ({ useAlert: () => fakes.alert }));

const USERS = [{ id: 1, email: "ada@example.it" }, { id: 2, email: "grace@example.it" }];

const toastOf = (title) => screen.getByText(title).closest("[data-sileo-toast]");

const renderDashboard = () => render(<><Toaster /><Dashboard /></>);

describe("Dashboard", () => {
    let user;
    let axiosInstance;
    let usersRequest;

    beforeEach(() => {
        localStorage.clear();
        storeSession();
        stubResizeObserver();
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.spyOn(console, "log").mockImplementation(() => {});

        // La richiesta degli utenti resta in sospeso finché il test non la risolve.
        usersRequest = {};
        axiosInstance = {
            get: vi.fn(() => new Promise((resolve, reject) => Object.assign(usersRequest, { resolve, reject }))),
        };
        fakes.auth = { logout: vi.fn(), createAxiosInstances: vi.fn(async () => axiosInstance) };
        fakes.alert = { activeAlert: vi.fn() };
        fakes.loading = { setIsLoading: vi.fn() };
        user = userEvent.setup();
    });

    afterEach(() => {
        act(() => sileo.clear());
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("shows the user's email and no holiday calendar (#237)", () => {
        renderDashboard();

        expect(screen.getByRole("heading", { level: 1, name: `Email: ${USER.email}` })).toBeVisible();
        expect(screen.queryByRole("heading", { name: /Festività/ })).not.toBeInTheDocument();
    });

    it("logs the user out with an info alert", async () => {
        renderDashboard();

        await user.click(screen.getByRole("button", { name: "Logout" }));

        expect(fakes.auth.logout).toHaveBeenCalledOnce();
        expect(fakes.alert.activeAlert).toHaveBeenCalledWith("info", "Hai effettuato il logout");
    });

    describe("user list", () => {
        it("shows loading feedback, then the users the backend returns", async () => {
            renderDashboard();
            const button = screen.getByRole("button", { name: "Lista degli utenti" });

            await user.click(button);

            expect(await screen.findByText("Caricamento utenti...")).toBeInTheDocument();
            expect(toastOf("Caricamento utenti...")).toHaveAttribute("data-state", "loading");
            expect(button).toBeDisabled();

            await act(async () => usersRequest.resolve({ data: USERS }));

            expect(await screen.findByText("Utenti caricati!")).toBeInTheDocument();
            expect(toastOf("Utenti caricati!")).toHaveAttribute("data-state", "success");
            expect(screen.getByText("1 - ada@example.it")).toBeVisible();
            expect(screen.getByText("2 - grace@example.it")).toBeVisible();
            expect(button).toBeEnabled();
        });

        it("asks the backend at the configured users endpoint", async () => {
            renderDashboard();

            await user.click(screen.getByRole("button", { name: "Lista degli utenti" }));

            expect(axiosInstance.get).toHaveBeenCalledWith("/api/v2/users");
        });

        it("shows an error toast and no users when the first request fails", async () => {
            renderDashboard();
            const button = screen.getByRole("button", { name: "Lista degli utenti" });
            await user.click(button);
            await screen.findByText("Caricamento utenti...");

            await act(async () => usersRequest.reject(new Error("Network Error")));

            expect(await screen.findByText("Errore!")).toBeInTheDocument();
            expect(toastOf("Errore!")).toHaveAttribute("data-state", "error");
            expect(screen.queryByText("1 - ada@example.it")).not.toBeInTheDocument();
            expect(fakes.loading.setIsLoading).toHaveBeenCalledWith(false);
            expect(button).toBeEnabled();
        });

        it("logs a failed request without the session token (#386)", async () => {
            const consoleOutput = spyConsoleOutput();
            const sessionToken = "session-token-386"; // secret-check: allow (valore finto del test)
            // Un errore axios come quello reale: porta la richiesta inviata con l'header Authorization.
            const failure = new AxiosError(
                "Request failed with status code 500",
                "ERR_BAD_RESPONSE",
                { headers: { Authorization: `Bearer ${sessionToken}` } },
                null,
                { status: 500, headers: {}, data: {} },
            );
            renderDashboard();
            await user.click(screen.getByRole("button", { name: "Lista degli utenti" }));
            await screen.findByText("Caricamento utenti...");

            await act(async () => usersRequest.reject(failure));

            expect(await screen.findByText("Errore!")).toBeInTheDocument();
            expect(console.error).toHaveBeenCalledOnce();
            expect(consoleOutput()).toContain("Request failed with status code 500");
            expect(consoleOutput()).toContain("500");
            expect(consoleOutput()).not.toContain(sessionToken);
        });

        it("gives no feedback but lets the user retry when no axios instance can be created", async () => {
            fakes.auth.createAxiosInstances.mockRejectedValueOnce(new Error("config.json not found"));
            renderDashboard();
            const button = screen.getByRole("button", { name: "Lista degli utenti" });

            await user.click(button);

            expect(fakes.loading.setIsLoading).toHaveBeenCalledWith(false);
            expect(button).toBeEnabled();
            expect(fakes.alert.activeAlert).not.toHaveBeenCalled();
            expect(screen.queryByText("Caricamento utenti...")).not.toBeInTheDocument();
            expect(screen.queryByText("Errore!")).not.toBeInTheDocument();
            expect(axiosInstance.get).not.toHaveBeenCalled();
        });

        it("logs the user out with a session expired alert when there is no session token", async () => {
            localStorage.removeItem("accessToken");
            renderDashboard();

            await user.click(screen.getByRole("button", { name: "Lista degli utenti" }));

            expect(fakes.auth.logout).toHaveBeenCalledOnce();
            expect(fakes.alert.activeAlert).toHaveBeenCalledWith("danger", "Sessione Scaduta");
            expect(fakes.auth.createAxiosInstances).not.toHaveBeenCalled();
            expect(screen.getByRole("button", { name: "Lista degli utenti" })).toBeEnabled();
        });
    });

    describe("feedback buttons", () => {
        it.each([
            ["Success", "success", "Questo è un toast di successo!"],
            ["Error", "danger", "Questo è un toast di errore!"],
            ["Info", "info", "Questo è un toast informativo!"],
            ["Warning", "warning", "Questo è un toast di avviso!"],
        ])("%s shows a %s alert on desktop", async (button, type, message) => {
            renderDashboard();

            await user.click(screen.getByRole("button", { name: button }));

            expect(fakes.alert.activeAlert).toHaveBeenCalledWith(type, message, true);
        });

        it.each([
            ["Success", "Successo", "Questo è un toast di successo!", "success"],
            ["Error", "Errore", "Questo è un toast di errore!", "error"],
            ["Info", "Info", "Questo è un toast informativo!", "info"],
            ["Warning", "Attenzione", "Questo è un toast di avviso!", "warning"],
        ])("%s shows a toast once switched to mobile", async (button, title, description, state) => {
            renderDashboard();
            const modeSwitch = screen.getByRole("button", { name: "Modalità mobile", pressed: false });

            await user.click(modeSwitch);
            await user.click(screen.getByRole("button", { name: button }));

            expect(modeSwitch).toHaveAttribute("aria-pressed", "true");
            expect(fakes.alert.activeAlert).toHaveBeenCalledWith("info", "Alert impostato su Mobile ");
            expect(await screen.findByText(description)).toBeInTheDocument();
            expect(toastOf(description)).toHaveAttribute("data-state", state);
            expect(within(toastOf(description)).getByText(title)).toBeInTheDocument();
            expect(fakes.alert.activeAlert).not.toHaveBeenCalledWith(expect.anything(), description, true);
        });

        it("goes back to alerts when switched back to desktop", async () => {
            renderDashboard();
            const modeSwitch = screen.getByRole("button", { name: "Modalità mobile", pressed: false });

            await user.click(modeSwitch);
            await user.click(modeSwitch);
            await user.click(screen.getByRole("button", { name: "Info" }));

            expect(fakes.alert.activeAlert).toHaveBeenCalledWith("info", "Alert impostato su Desktop ");
            expect(fakes.alert.activeAlert).toHaveBeenLastCalledWith("info", "Questo è un toast informativo!", true);
        });
    });
});
