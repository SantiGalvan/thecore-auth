import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConfigFileReader from "./ConfigFileReader";

describe("ConfigFileReader", () => {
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
});
