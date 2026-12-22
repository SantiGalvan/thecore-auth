import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConfigFileReader from "./ConfigFileReader";

describe("ConfigFileReader", () => {
    // Il componente è deprecato (#456): silenzia il suo warning in tutti i test, così l'output resta pulito.
    beforeEach(() => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("asks the user for the config.json file", () => {
        render(<ConfigFileReader handleSelectFile={() => {}} />);

        expect(screen.getByRole("heading")).toHaveTextContent(
            "Seleziona il file config.json per recuperare le chiavi univoche del dispositivo"
        );
    });

    it("hands the file selection to the host app when the user clicks the button", async () => {
        const user = userEvent.setup();
        const handleSelectFile = vi.fn();
        render(<ConfigFileReader handleSelectFile={handleSelectFile} />);

        await user.click(screen.getByRole("button", { name: "Seleziona file" }));

        expect(handleSelectFile).toHaveBeenCalledOnce();
    });

    it("renders no file input of its own", () => {
        const { container } = render(<ConfigFileReader handleSelectFile={() => {}} />);

        expect(container.querySelector("input")).toBeNull();
    });

    // L'animazione d'ingresso non ha ruolo né testo: il pannello è il container dell'heading.
    describe("entrance animation", () => {
        const panel = () => screen.getByRole("heading").parentElement;

        it("fades in on the config page when shown", () => {
            const { rerender } = render(<ConfigFileReader isConfigPage show={false} handleSelectFile={() => {}} />);
            expect(panel()).toHaveClass("opacity-0");

            rerender(<ConfigFileReader isConfigPage show handleSelectFile={() => {}} />);
            expect(panel()).toHaveClass("opacity-100");
        });

        it("is not animated outside the config page", () => {
            render(<ConfigFileReader show={false} handleSelectFile={() => {}} />);

            expect(panel()).not.toHaveClass("opacity-0");
            expect(panel()).not.toHaveClass("opacity-100");
        });
    });

    // Deprecazione (#456, ADR 0016): un solo warning per caricamento pagina. Ogni test carica un
    // modulo nuovo, come farebbe una pagina appena aperta.
    describe("deprecation", () => {
        const DEPRECATION = expect.stringMatching(/ConfigFileReader.*deprecat.*ConfigFileReaderAllBrowser.*1\.0\.0/);

        const loadFreshReader = async () => {
            vi.resetModules();
            return (await import("./ConfigFileReader")).default;
        };

        it("warns once per page load, naming ConfigFileReaderAllBrowser and 1.0.0, however many times it renders or mounts", async () => {
            const FreshReader = await loadFreshReader();

            const first = render(<FreshReader handleSelectFile={() => {}} />);
            first.rerender(<FreshReader handleSelectFile={() => {}} show />);
            first.unmount();
            render(<FreshReader handleSelectFile={() => {}} />);

            expect(console.warn.mock.calls).toEqual([[DEPRECATION]]);
        });

        it("warns again on the next page load", async () => {
            const FirstLoad = await loadFreshReader();
            render(<FirstLoad handleSelectFile={() => {}} />);
            const NextLoad = await loadFreshReader();
            render(<NextLoad handleSelectFile={() => {}} />);

            expect(console.warn).toHaveBeenCalledTimes(2);
        });

        it("still asks for the file and hands the selection to the host app", async () => {
            const user = userEvent.setup();
            const handleSelectFile = vi.fn();
            const FreshReader = await loadFreshReader();
            render(<FreshReader handleSelectFile={handleSelectFile} />);

            expect(screen.getByRole("heading")).toHaveTextContent(
                "Seleziona il file config.json per recuperare le chiavi univoche del dispositivo"
            );
            await user.click(screen.getByRole("button", { name: "Seleziona file" }));
            expect(handleSelectFile).toHaveBeenCalledOnce();
        });
    });
});
