import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { stubResizeObserver } from "../../test/hostPage.js";
import { failingImport } from "../../test/failingImport.js";

// ConfigContext mockato tramite il suo hook (seam S3). Libreria dei toast e rilevamento del dispositivo
// arrivano on demand (ADR 0013): ogni test riparte da moduli nuovi, quindi da chunk non ancora caricati.
const fakes = vi.hoisted(() => ({ config: {}, sileo: { failures: 0 }, parser: { failures: 0 } }));

vi.mock("../config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));

const USER_AGENTS = {
    iPhone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    androidTablet: "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
};

const stubUserAgent = (userAgent) => {
    Object.defineProperty(navigator, "userAgent", { value: userAgent, configurable: true });
};

// Una pagina di una host app che lancia un alert, dentro un frame che lo mostra come DefaultLayout.
// Con `toaster: false` il test non carica sileo: un modulo mockato già caricato resta in cache e non
// fallirebbe più per l'alert provider.
const renderPage = async ({ toaster = true } = {}) => {
    vi.resetModules();
    vi.doMock("sileo", failingImport(fakes.sileo));
    vi.doMock("ua-parser-js", failingImport(fakes.parser));
    const [{ AlertProvider }, { useAlert }, { default: Alert }] = await Promise.all([
        import("./AlertContext"),
        import("./useAlert.js"),
        import("../../components/alert/Alert"),
    ]);
    const Toaster = toaster ? (await import("sileo")).Toaster : () => null;
    const Page = () => {
        const { showAlert, activeAlert } = useAlert();
        return (
            <>
                {showAlert && <Alert />}
                <Toaster />
                <button onClick={() => activeAlert("success", "Saved")}>Save</button>
                <button onClick={() => activeAlert("success", "Saved on device", "banner")}>Save with banner</button>
                <button onClick={() => { activeAlert("success", "Saved"); activeAlert("warning", "Disk almost full"); }}>Save twice</button>
                <button onClick={() => { activeAlert("success", "Saved"); activeAlert("success", "Saved on device", "banner"); }}>Save then banner</button>
            </>
        );
    };
    return render(<AlertProvider><Page /></AlertProvider>);
};

describe("AlertProvider with the toast chunk loaded on demand", () => {
    let user;

    beforeEach(() => {
        fakes.config = { alertTimeout: 3000, sileoToastEnabled: true };
        fakes.sileo.failures = 0;
        fakes.parser.failures = 0;
        user = userEvent.setup();
        stubResizeObserver();
    });

    afterEach(async () => {
        fakes.sileo.failures = 0;
        fakes.parser.failures = 0;
        const { sileo } = await import("sileo");
        act(() => sileo.clear());
        vi.doUnmock("sileo");
        vi.doUnmock("ua-parser-js");
        delete navigator.userAgent;
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("shows an alert raised on a phone as a toast once the chunk is ready", async () => {
        stubUserAgent(USER_AGENTS.iPhone);
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByText("Successo")).toBeInTheDocument();
        expect(screen.getByText("Saved")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    // Sileo mostra un toast alla volta: come a chunk caricato, resta l'ultimo alert lanciato.
    it("keeps the order of the alerts raised while the chunk is loading", async () => {
        stubUserAgent(USER_AGENTS.iPhone);
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save twice" }));

        expect(await screen.findByText("Attenzione")).toBeInTheDocument();
        expect(screen.getByText("Disk almost full")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("keeps the later banner when an earlier alert is still waiting for the chunk", async () => {
        stubUserAgent(USER_AGENTS.windows);
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save then banner" }));
        await vi.waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Saved on device"));
        // L'alert precedente, arrivato a chunk caricato, non deve sovrascrivere quello più recente.
        await new Promise((resolve) => setTimeout(resolve, 200));

        expect(screen.getByRole("alert")).toHaveTextContent("Saved on device");
    });

    it("shows an alert raised on a tablet as a toast too", async () => {
        stubUserAgent(USER_AGENTS.androidTablet);
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByText("Successo")).toBeInTheDocument();
    });

    it("shows the banner on a desktop, as today", async () => {
        stubUserAgent(USER_AGENTS.windows);
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Saved");
        expect(screen.queryByText("Successo")).not.toBeInTheDocument();
    });

    it("shows the banner when the toast library cannot be loaded, so the alert is not lost", async () => {
        stubUserAgent(USER_AGENTS.iPhone);
        fakes.sileo.failures = 1;
        await renderPage({ toaster: false });

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Saved");
    });

    it("shows the banner when the device detection cannot be loaded, so the alert is not lost", async () => {
        stubUserAgent(USER_AGENTS.iPhone);
        fakes.parser.failures = 1;
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Saved");
        expect(screen.queryByText("Successo")).not.toBeInTheDocument();
    });

    it("shows the banner when the toast library throws, so the alert is not lost", async () => {
        stubUserAgent(USER_AGENTS.iPhone);
        await renderPage();
        const { sileo } = await import("sileo");
        vi.spyOn(sileo, "success").mockImplementation(() => { throw new Error("toast failed"); });

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Saved");
    });

    it("tries to load the chunk again on the next alert", async () => {
        stubUserAgent(USER_AGENTS.iPhone);
        fakes.parser.failures = 1;
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save" }));
        await screen.findByRole("alert");
        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByText("Successo")).toBeInTheDocument();
    });

    it.each([
        ["mobile", USER_AGENTS.windows],
        ["tablet", USER_AGENTS.windows],
    ])("uses customDeviceType %s without loading the device detection", async (deviceType, userAgent) => {
        stubUserAgent(userAgent);
        fakes.config.customDeviceType = deviceType;
        // Un caricamento del rilevamento fallirebbe e mostrerebbe il banner al posto del toast.
        fakes.parser.failures = Infinity;
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByText("Successo")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("uses customDeviceType desktop over a detected phone", async () => {
        stubUserAgent(USER_AGENTS.iPhone);
        fakes.config.customDeviceType = "desktop";
        fakes.parser.failures = Infinity;
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Saved");
    });

    it("shows the banner for a custom alert type, as today", async () => {
        stubUserAgent(USER_AGENTS.iPhone);
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save with banner" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Saved on device");
    });

    it("shows the banner with toasts disabled, as today", async () => {
        stubUserAgent(USER_AGENTS.iPhone);
        fakes.config.sileoToastEnabled = false;
        await renderPage();

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Saved");
    });
});
