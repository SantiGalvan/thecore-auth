import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DefaultAutoLoginFallback from "./DefaultAutoLoginFallback";

const networkError = { request: {} };
const httpError = (status) => ({ request: {}, response: { status } });

describe("DefaultAutoLoginFallback", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it.each([
        ["the server is unreachable", networkError, "Impossibile raggiungere il server.", "Controlla la connessione di rete e riprova."],
        ["the backend token is rejected", httpError(401), "Token non valido o scaduto.", "Le credenziali di accesso automatico non sono più valide."],
        ["the backend token is forbidden", httpError(403), "Token non valido o scaduto.", "Le credenziali di accesso automatico non sono più valide."],
        ["the server fails", httpError(500), "Errore del server.", "Il servizio non è al momento disponibile. Riprova più tardi."],
        ["the backend answers another status", httpError(404), "Errore 404.", "Si è verificato un errore imprevisto."],
        ["the error carries no request", new Error("boom"), "Accesso automatico non riuscito.", "Si è verificato un errore imprevisto."],
        ["there is no error", undefined, "Accesso automatico non riuscito.", "Si è verificato un errore imprevisto."],
    ])("tells the user what went wrong when %s", (_cause, error, message, detail) => {
        render(<DefaultAutoLoginFallback error={error} />);

        expect(screen.getByText(message)).toBeVisible();
        expect(screen.getByText(detail)).toBeVisible();
    });

    it("runs the autologin retry, without reloading the page, when the user retries (#212)", async () => {
        const reload = vi.fn();
        vi.stubGlobal("location", { ...window.location, reload });
        const retry = vi.fn();
        const user = userEvent.setup();
        render(<DefaultAutoLoginFallback error={networkError} retry={retry} />);

        await user.click(screen.getByRole("button", { name: "Riprova" }));

        expect(retry).toHaveBeenCalledOnce();
        expect(reload).not.toHaveBeenCalled();
    });
});
