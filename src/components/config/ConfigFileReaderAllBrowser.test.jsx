import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
// Safari su iPadOS 13+ chiede i siti desktop di default e invia lo user agent di macOS.
const IPAD_DESKTOP_MODE = MAC_SAFARI;

const IOS_HINT = /Su iPhone\/iPad: ricevi il file/;
const configFile = new File(['{"deviceKey":"abc"}'], "config.json", { type: "application/json" });
const image = new File(["p"], "photo.png", { type: "image/png" });

// Il controllo iOS gira al caricamento del modulo (seam S4): stubba il browser, poi importa una copia nuova.
const loadReader = async ({ userAgent = DESKTOP, maxTouchPoints = 0 } = {}) => {
    vi.stubGlobal("navigator", { ...navigator, userAgent, maxTouchPoints });
    vi.resetModules();
    return (await import("./ConfigFileReaderAllBrowser")).default;
};

// L'input file è nascosto dietro il pulsante "Seleziona file" e non ha una label propria.
const fileInput = (container) => container.querySelector("input[type='file']");

describe("ConfigFileReaderAllBrowser", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("asks the user for the config.json file", async () => {
        const ConfigFileReaderAllBrowser = await loadReader();
        render(<ConfigFileReaderAllBrowser handleFileChange={() => {}} />);

        expect(screen.getByRole("heading")).toHaveTextContent(
            "Seleziona il file config.json per recuperare le chiavi univoche del dispositivo"
        );
    });

    it("opens the file picker when the user clicks the button", async () => {
        const user = userEvent.setup();
        const ConfigFileReaderAllBrowser = await loadReader();
        const { container } = render(<ConfigFileReaderAllBrowser handleFileChange={() => {}} />);
        const pickerOpened = vi.fn();
        fileInput(container).addEventListener("click", pickerOpened);

        await user.click(screen.getByRole("button", { name: "Seleziona file" }));

        expect(pickerOpened).toHaveBeenCalledOnce();
    });

    it("hands the file the user picks to the host app", async () => {
        const user = userEvent.setup();
        const ConfigFileReaderAllBrowser = await loadReader();
        const handleFileChange = vi.fn();
        const { container } = render(<ConfigFileReaderAllBrowser handleFileChange={handleFileChange} />);

        await user.upload(fileInput(container), configFile);

        expect(handleFileChange).toHaveBeenCalledOnce();
        const [event] = handleFileChange.mock.calls[0];
        expect(event.target.files[0]).toBe(configFile);
    });

    it("clears the previous pick when the user opens the file picker again", async () => {
        // Permette all'utente di scegliere di nuovo lo stesso config.json (#162).
        const user = userEvent.setup();
        const ConfigFileReaderAllBrowser = await loadReader();
        const { container } = render(<ConfigFileReaderAllBrowser handleFileChange={() => {}} />);
        await user.upload(fileInput(container), configFile);
        const pickerOpened = vi.fn();
        fileInput(container).addEventListener("click", pickerOpened);

        await user.click(screen.getByRole("button", { name: "Seleziona file" }));

        expect(fileInput(container)).toHaveValue("");
        expect(fileInput(container).files).toHaveLength(0);
        expect(pickerOpened).toHaveBeenCalledOnce();
    });

    it("offers only JSON files in the file picker", async () => {
        const user = userEvent.setup();
        const ConfigFileReaderAllBrowser = await loadReader();
        const handleFileChange = vi.fn();
        const { container } = render(<ConfigFileReaderAllBrowser handleFileChange={handleFileChange} />);

        expect(fileInput(container)).toHaveAttribute("accept", ".json");
        // user-event applica `accept` come fa il picker del browser: l'immagine non si può scegliere.
        await user.upload(fileInput(container), image);

        expect(handleFileChange).not.toHaveBeenCalled();
    });

    it("tells iPhone users to save the file in the Files app first", async () => {
        const ConfigFileReaderAllBrowser = await loadReader({ userAgent: IPHONE, maxTouchPoints: 5 });
        render(<ConfigFileReaderAllBrowser handleFileChange={() => {}} />);

        expect(screen.getByText(IOS_HINT)).toBeVisible();
    });

    it("shows no iOS hint on a desktop browser", async () => {
        const ConfigFileReaderAllBrowser = await loadReader({ userAgent: DESKTOP });
        render(<ConfigFileReaderAllBrowser handleFileChange={() => {}} />);

        expect(screen.queryByText(IOS_HINT)).not.toBeInTheDocument();
    });

    it("tells iPad users in desktop mode to save the file in the Files app first (#160)", async () => {
        const ConfigFileReaderAllBrowser = await loadReader({ userAgent: IPAD_DESKTOP_MODE, maxTouchPoints: 5 });
        render(<ConfigFileReaderAllBrowser handleFileChange={() => {}} />);

        expect(screen.getByText(IOS_HINT)).toBeVisible();
    });

    it("shows no iOS hint on a Mac, which has the same user agent but no touch screen", async () => {
        const ConfigFileReaderAllBrowser = await loadReader({ userAgent: MAC_SAFARI, maxTouchPoints: 0 });
        render(<ConfigFileReaderAllBrowser handleFileChange={() => {}} />);

        expect(screen.queryByText(IOS_HINT)).not.toBeInTheDocument();
    });

    // Testi configurabili (#456): senza prop restano i testi italiani di oggi, coperti dai test sopra.
    describe("custom texts", () => {
        it("shows the title the host app passes", async () => {
            const ConfigFileReaderAllBrowser = await loadReader();
            render(<ConfigFileReaderAllBrowser title="Select the device config.json" handleFileChange={() => {}} />);

            expect(screen.getByRole("heading")).toHaveTextContent(/^Select the device config\.json$/);
        });

        it("shows the iOS hint the host app passes on an iPhone", async () => {
            const ConfigFileReaderAllBrowser = await loadReader({ userAgent: IPHONE, maxTouchPoints: 5 });
            render(<ConfigFileReaderAllBrowser iosHint="Save config.json in Files first." handleFileChange={() => {}} />);

            expect(screen.getByText("Save config.json in Files first.")).toBeVisible();
            expect(screen.queryByText(IOS_HINT)).not.toBeInTheDocument();
        });

        it("still shows no iOS hint on a desktop browser when the host app passes one", async () => {
            const ConfigFileReaderAllBrowser = await loadReader({ userAgent: DESKTOP });
            render(<ConfigFileReaderAllBrowser iosHint="Save config.json in Files first." handleFileChange={() => {}} />);

            expect(screen.queryByText("Save config.json in Files first.")).not.toBeInTheDocument();
        });

        it("opens the file picker from a button with the label the host app passes", async () => {
            const user = userEvent.setup();
            const ConfigFileReaderAllBrowser = await loadReader();
            const { container } = render(<ConfigFileReaderAllBrowser buttonLabel="Choose file" handleFileChange={() => {}} />);
            const pickerOpened = vi.fn();
            fileInput(container).addEventListener("click", pickerOpened);

            await user.click(screen.getByRole("button", { name: "Choose file" }));

            expect(pickerOpened).toHaveBeenCalledOnce();
        });
    });

    // L'animazione d'ingresso non ha ruolo né testo: il pannello è il container dell'heading.
    describe("entrance animation", () => {
        const panel = () => screen.getByRole("heading").parentElement;

        it("fades in on the config page when shown", async () => {
            const ConfigFileReaderAllBrowser = await loadReader();
            const { rerender } = render(<ConfigFileReaderAllBrowser isConfigPage show={false} handleFileChange={() => {}} />);
            expect(panel()).toHaveClass("opacity-0");

            rerender(<ConfigFileReaderAllBrowser isConfigPage show handleFileChange={() => {}} />);
            expect(panel()).toHaveClass("opacity-100");
        });

        it("is not animated outside the config page", async () => {
            const ConfigFileReaderAllBrowser = await loadReader();
            render(<ConfigFileReaderAllBrowser show={false} handleFileChange={() => {}} />);

            expect(panel()).not.toHaveClass("opacity-0");
            expect(panel()).not.toHaveClass("opacity-100");
        });
    });
});
