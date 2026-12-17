import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { stubResizeObserver } from "../test/hostPage.js";

// ConfigContext mockato tramite il suo hook (seam S3); alert, loading e modal sono i provider veri.
const fakes = vi.hoisted(() => ({ config: {} }));

vi.mock("../contexts/config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));

// La libreria dei toast si carica una volta per modulo: ogni test riparte da moduli nuovi, quindi da una
// libreria non ancora caricata, come all'apertura della host app (#423).
const loadLayoutTree = async (mockModules = () => {}) => {
    vi.resetModules();
    mockModules();
    const [{ default: DefaultLayout }, { LoadingProvider }, { AlertProvider }, { useAlert }, { ModalProvider }, { useToast }] =
        await Promise.all([
            import("./DefaultLayout"),
            import("../contexts/loading/LoadingContext"),
            import("../contexts/alert/AlertContext"),
            import("../contexts/alert/useAlert.js"),
            import("../contexts/modal/ModalContext"),
            import("../hooks/toast/useToast"),
        ]);

    // Una pagina di una host app che dà feedback con un alert o con un toast diretto.
    const Page = () => {
        const { activeAlert } = useAlert();
        const toast = useToast();
        return (
            <>
                <button onClick={() => activeAlert("info", "Saved")}>Save</button>
                <button onClick={() => toast.success("Saved to the cloud")}>Notify</button>
            </>
        );
    };

    return () => render(
        <MemoryRouter initialEntries={["/dashboard"]}>
            <LoadingProvider>
                <AlertProvider>
                    <ModalProvider>
                        <Routes>
                            <Route element={<DefaultLayout />}>
                                <Route path="/dashboard" element={<Page />} />
                            </Route>
                        </Routes>
                    </ModalProvider>
                </AlertProvider>
            </LoadingProvider>
        </MemoryRouter>
    );
};

const toastViewport = () => document.querySelector("[data-sileo-viewport]");

describe("DefaultLayout toasts", () => {
    let user;
    let renderLayout;

    // Un OS in dark mode: sileo 0.1.6 legge prefers-color-scheme tramite matchMedia.
    beforeEach(async () => {
        user = userEvent.setup();
        fakes.config = { alertTimeout: 10000, sileoToastEnabled: false };
        stubResizeObserver();
        vi.stubGlobal("matchMedia", (query) => ({
            media: query,
            matches: query === "(prefers-color-scheme: dark)",
            addEventListener: () => {},
            removeEventListener: () => {},
        }));
        renderLayout = await loadLayoutTree();
    });

    afterEach(async () => {
        // Lo store dei toast di sileo è a livello di modulo: senza clear il toast passa ai test successivi (#419).
        const { sileo } = await import("sileo");
        act(() => sileo.clear());
        vi.unstubAllGlobals();
    });

    it("look the same in every host app, even on a dark-mode OS (#311)", async () => {
        renderLayout();

        await user.click(screen.getByRole("button", { name: "Notify" }));

        expect(await screen.findByText("Saved to the cloud")).toBeInTheDocument();
        // Il colore del toast non ha ruolo né testo: si legge dagli attributi che sileo mette nel DOM.
        // #000000 è il fill di default del pacchetto (defaultOptions in DefaultLayout), non quello dell'OS.
        expect(toastViewport()).not.toHaveAttribute("data-theme");
        expect(toastViewport().querySelector("[data-sileo-pill]")).toHaveAttribute("fill", "#000000");
    });

    it("show a toast raised through useToast even when the installation does not enable toasts", async () => {
        renderLayout();

        await user.click(screen.getByRole("button", { name: "Notify" }));

        const title = await screen.findByText("Saved to the cloud");
        expect(title.closest("[data-sileo-toast]")).toHaveAttribute("data-state", "success");
    });

    it("are ready at startup when the installation enables them: an alert on mobile shows as a toast", async () => {
        fakes.config = { ...fakes.config, sileoToastEnabled: true, customDeviceType: "mobile" };
        renderLayout();

        await user.click(screen.getByRole("button", { name: "Save" }));

        const title = await screen.findByText("Saved");
        expect(title.closest("[data-sileo-toast]")).toHaveAttribute("data-state", "info");
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("use the position and options of sileoToastConfig", async () => {
        fakes.config.sileoToastConfig = { position: "top-center", options: { fill: "#123456" } };
        renderLayout();

        await user.click(screen.getByRole("button", { name: "Notify" }));

        await screen.findByText("Saved to the cloud");
        expect(toastViewport()).toHaveAttribute("data-position", "top-center");
        expect(toastViewport().querySelector("[data-sileo-pill]")).toHaveAttribute("fill", "#123456");
    });

    describe("when the toast library fails to load at startup", () => {
        // La factory che lancia fa rifiutare l'import dinamico, come un chunk che la rete non consegna.
        const library = { failures: 0 };

        // L'alert provider importa ancora sileo staticamente (#423): qui lo si sostituisce, così l'unico
        // a caricare la libreria è il layout.
        const mockModules = () => {
            vi.doMock("sileo", async (importOriginal) => {
                if (library.failures > 0) {
                    library.failures -= 1;
                    throw new Error("chunk not delivered");
                }
                return importOriginal();
            });
            vi.doMock("../contexts/alert/AlertContext", () => ({ AlertProvider: ({ children }) => children }));
            vi.doMock("../contexts/alert/useAlert.js", () => ({ useAlert: () => ({ showAlert: false, activeAlert: () => {} }) }));
        };

        afterEach(() => {
            vi.doUnmock("sileo");
            vi.doUnmock("../contexts/alert/AlertContext");
            vi.doUnmock("../contexts/alert/useAlert.js");
            vi.restoreAllMocks();
        });

        it("logs nothing, and the next direct toast loads the library and is shown", async () => {
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            library.failures = 1;
            fakes.config = { ...fakes.config, sileoToastEnabled: true };
            renderLayout = await loadLayoutTree(mockModules);
            renderLayout();
            await vi.waitFor(() => expect(library.failures).toBe(0));

            await user.click(screen.getByRole("button", { name: "Notify" }));

            expect(await screen.findByText("Saved to the cloud")).toBeInTheDocument();
            expect(warn).not.toHaveBeenCalled();
        });
    });
});
