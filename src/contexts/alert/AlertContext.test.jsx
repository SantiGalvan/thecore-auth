import { Component } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { sileo, Toaster } from "sileo";
import { AlertProvider } from "./AlertContext";
import { useAlert } from "./useAlert.js";
import Alert from "../../components/alert/Alert";
import { stubResizeObserver } from "../../test/hostPage.js";

// ConfigContext mockato tramite il suo hook (seam S3). Il banner dell'alert è quello vero, mostrato
// come lo mostra DefaultLayout; i toast passano dal vero toaster Sileo.
const fakes = vi.hoisted(() => ({ config: {} }));

vi.mock("../config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));

const ALERT_TIMEOUT = 3000;

// Una pagina di una host app che lancia alert, dentro un frame che li mostra come DefaultLayout.
const Page = () => {
    const { showAlert, activeAlert, closeAlert } = useAlert();
    return (
        <>
            {showAlert && <Alert />}
            <Toaster />
            <button onClick={() => activeAlert("danger", "Save failed")}>Raise danger</button>
            <button onClick={() => activeAlert("info", "New version")}>Raise info</button>
            <button onClick={() => activeAlert("success", "Saved")}>Raise success</button>
            <button onClick={() => activeAlert("warning", "Disk almost full")}>Raise warning</button>
            <button onClick={() => activeAlert("notice", "Heads up")}>Raise unknown type</button>
            <button onClick={() => activeAlert("toString", "Heads up")}>Raise inherited name</button>
            <button onClick={() => activeAlert("success", "Saved on device", "banner")}>Raise banner</button>
            <button onClick={closeAlert}>Close from page</button>
        </>
    );
};

const renderPage = () => render(<AlertProvider><Page /></AlertProvider>);

// Intercetta un crash di render così appare come alert mancante invece che come errore non gestito.
class CrashGuard extends Component {
    state = { crashed: false };
    static getDerivedStateFromError() { return { crashed: true }; }
    render() { return this.state.crashed ? <p>The page crashed</p> : this.props.children; }
}
const advance = (ms) => act(() => vi.advanceTimersByTime(ms));

describe("AlertProvider", () => {
    let user;

    beforeEach(() => {
        fakes.config = { alertTimeout: ALERT_TIMEOUT, sileoToastEnabled: false };
        // L'orologio finto scorre comunque in tempo reale, così Testing Library e user-event continuano a funzionare;
        // i controlli prima di una scadenza lasciano un margine per questa deriva.
        vi.useFakeTimers({
            shouldAdvanceTime: true,
            toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
        });
        user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        stubResizeObserver();
    });

    afterEach(() => {
        act(() => sileo.clear());
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe("banner", () => {
        it.each([
            ["danger", "Raise danger", "Save failed", "bg-danger"],
            ["info", "Raise info", "New version", "bg-info"],
            ["success", "Raise success", "Saved", "bg-success"],
            ["warning", "Raise warning", "Disk almost full", "bg-warning"],
        ])("shows a %s alert with its message and colors", async (_type, button, message, color) => {
            renderPage();

            await user.click(screen.getByRole("button", { name: button }));
            const alert = await screen.findByRole("alert");

            expect(alert).toHaveTextContent(message);
            expect(alert).toHaveClass(color);
            // Ogni tipo ha la propria icona accanto al messaggio.
            expect(alert.querySelector("svg")).toBeInTheDocument();
        });

        it("hides itself after the alert timeout", async () => {
            renderPage();

            await user.click(screen.getByRole("button", { name: "Raise success" }));
            await screen.findByRole("alert");

            advance(ALERT_TIMEOUT - 200);
            expect(screen.getByRole("alert")).toBeInTheDocument();

            advance(200);
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("hides when the user closes it", async () => {
            renderPage();

            await user.click(screen.getByRole("button", { name: "Raise success" }));
            await screen.findByRole("alert");
            await user.click(screen.getByRole("button", { name: "Close" }));

            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("replaces the current alert with a new one and restarts its timeout", async () => {
            renderPage();

            await user.click(screen.getByRole("button", { name: "Raise success" }));
            await screen.findByRole("alert");
            advance(ALERT_TIMEOUT - 500);

            await user.click(screen.getByRole("button", { name: "Raise danger" }));
            expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
            expect(screen.getByRole("alert")).not.toHaveTextContent("Saved");

            advance(1000);
            expect(screen.getByRole("alert")).toHaveTextContent("Save failed");
        });

        it("keeps the last alert closed when closeAlert is called with no alert shown", async () => {
            renderPage();

            await user.click(screen.getByRole("button", { name: "Raise success" }));
            await screen.findByRole("alert");
            await user.click(screen.getByRole("button", { name: "Close" }));

            // Intenzionale (#132): closeAlert nasconde sempre il banner, non lo alterna.
            await user.click(screen.getByRole("button", { name: "Close from page" }));
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("shows no alert when closeAlert is called before any alert was raised", async () => {
            renderPage();

            // Intenzionale (#132): non compare nessun banner vuoto.
            await user.click(screen.getByRole("button", { name: "Close from page" }));
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        // Anche un nome ereditato da un oggetto, come toString, non è un tipo di alert.
        it.each(["Raise unknown type", "Raise inherited name"])("shows an alert of a type it does not know with the info look (#126): %s", async (button) => {
            render(<CrashGuard><AlertProvider><Page /></AlertProvider></CrashGuard>);

            await user.click(screen.getByRole("button", { name: "Raise info" }));
            const infoIcon = (await screen.findByRole("alert")).querySelector("svg").outerHTML;

            await user.click(screen.getByRole("button", { name: button }));
            const alert = await screen.findByText("Heads up").then(() => screen.getByRole("alert"));

            expect(alert).toHaveClass("bg-info");
            // L'icona accanto al messaggio è quella info.
            expect(alert.querySelector("svg").outerHTML).toBe(infoIcon);
        });

        it("is used even with Sileo enabled when the device is a desktop", async () => {
            fakes.config.sileoToastEnabled = true;
            renderPage();

            await user.click(screen.getByRole("button", { name: "Raise success" }));

            expect(await screen.findByRole("alert")).toHaveTextContent("Saved");
        });

        it("is used on mobile when Sileo is disabled", async () => {
            fakes.config.customDeviceType = "mobile";
            renderPage();

            await user.click(screen.getByRole("button", { name: "Raise success" }));

            expect(await screen.findByRole("alert")).toHaveTextContent("Saved");
        });
    });

    // L'alert compare 50 ms dopo activeAlert: il timer di quel ritardo non deve sopravvivere al provider (#446).
    // Gli alert partono dall'API useAlert, come li lancia una host app: con l'orologio fermo l'asyncWrapper di
    // Testing Library, dopo ogni evento di user-event, aspetterebbe per sempre un setTimeout(0) finto.
    describe("alert delay", () => {
        const ALERT_DELAY = 50;

        // Lascia che la coda degli alert arrivi a programmare il banner, senza far scorrere l'orologio: con i
        // toast disabilitati bastano pochi microtask, dieci lasciano margine.
        const flushAlertQueue = () => act(async () => {
            for (let i = 0; i < 10; i++) await Promise.resolve();
        });

        beforeEach(() => {
            // Orologio finto fermo: con shouldAdvanceTime la deriva in tempo reale potrebbe superare i 50 ms.
            vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
        });

        it("leaves no pending timer when the provider unmounts before the alert shows", async () => {
            const { result, unmount } = renderHook(() => useAlert(), { wrapper: AlertProvider });

            act(() => result.current.activeAlert("success", "Saved"));
            await flushAlertQueue();
            expect(vi.getTimerCount()).toBe(1);

            unmount();

            // Una host app che smonta il provider a fine test non trova più timer che scattano dopo il teardown.
            expect(vi.getTimerCount()).toBe(0);
        });

        it("shows only the last of two alerts raised within the delay", async () => {
            const ShownAlert = () => useAlert().showAlert && <Alert />;
            const { result } = renderHook(() => useAlert(), {
                wrapper: ({ children }) => <AlertProvider>{children}<ShownAlert /></AlertProvider>,
            });

            act(() => result.current.activeAlert("success", "Saved"));
            await flushAlertQueue();
            advance(ALERT_DELAY - 20);
            act(() => result.current.activeAlert("danger", "Save failed"));
            await flushAlertQueue();

            // Il ritardo del primo alert è scaduto, ma il secondo lo ha già sostituito.
            advance(20);
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();

            advance(ALERT_DELAY - 20);
            expect(screen.getByRole("alert")).toHaveTextContent("Save failed");
        });
    });

    describe("toast on mobile and tablet with Sileo enabled", () => {
        beforeEach(() => {
            fakes.config = { ...fakes.config, sileoToastEnabled: true, customDeviceType: "mobile" };
        });

        it.each([
            ["Raise danger", "Errore", "Save failed", "error"],
            ["Raise info", "Info", "New version", "info"],
            ["Raise success", "Successo", "Saved", "success"],
            ["Raise warning", "Attenzione", "Disk almost full", "warning"],
            ["Raise unknown type", "Info", "Heads up", "info"],
        ])("%s shows a %s toast instead of the banner", async (button, title, message, state) => {
            renderPage();

            await user.click(screen.getByRole("button", { name: button }));
            const toastTitle = await screen.findByText(title);

            expect(toastTitle.closest("[data-sileo-toast]")).toHaveAttribute("data-state", state);
            expect(screen.getByText(message)).toBeInTheDocument();
            advance(100);
            expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        });

        it("shows a toast on a tablet too", async () => {
            fakes.config.customDeviceType = "tablet";
            renderPage();

            await user.click(screen.getByRole("button", { name: "Raise success" }));

            expect(await screen.findByText("Successo")).toBeInTheDocument();
        });

        it("shows the banner instead when the page asks for a custom type", async () => {
            renderPage();

            await user.click(screen.getByRole("button", { name: "Raise banner" }));

            expect(await screen.findByRole("alert")).toHaveTextContent("Saved on device");
            expect(screen.queryByText("Successo")).not.toBeInTheDocument();
        });
    });

    it("exposes the colors of every alert type", () => {
        const { result } = renderHook(() => useAlert(), { wrapper: AlertProvider });

        expect(Object.keys(result.current.alertConfig)).toEqual(["danger", "info", "success", "warning"]);
        expect(result.current.alertConfig.warning).toEqual({
            bgColor: "bg-warning",
            textColor: "text-warning-text",
            buttonBg: "bg-warning",
            hoverBg: "hover:bg-warning-hover",
            focusRing: "focus:ring-warning-progress",
            progressColor: "bg-warning-progress",
        });
    });

    it("throws when useAlert is called outside the provider", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(() => renderHook(() => useAlert())).toThrow("Non puoi modificare l'alert");
    });
});
