import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CardInputTag from "./CardInputTag";

const readTag = { valueTID: "E2003412AABBCCDD", valueEPC: "300833B2DDD9014000000000" };
const writeButton = () => screen.queryByRole("button", { name: "Scrivi tag" });

describe("CardInputTag", () => {
    it("shows the TID and EPC the reader returned under the card title", () => {
        render(<CardInputTag title="TAG A" tag="a" showTag value={readTag} />);

        expect(screen.getByRole("heading", { name: "TAG A" })).toBeInTheDocument();
        expect(screen.getByLabelText("TID")).toHaveValue(readTag.valueTID);
        expect(screen.getByLabelText("EPC")).toHaveValue(readTag.valueEPC);
        expect(screen.getByLabelText("TID")).toBeDisabled();
        expect(screen.getByLabelText("EPC")).toBeDisabled();
    });

    it("asks the user to read the tag while nothing has been read", () => {
        render(<CardInputTag title="TAG A" showTag />);

        expect(screen.getByLabelText("TID")).toHaveValue("");
        expect(screen.getByLabelText("TID")).toHaveAttribute("placeholder", "Leggi TAG A");
        expect(screen.getByLabelText("EPC")).toHaveAttribute("placeholder", "Leggi TAG A");
    });

    it("keeps the fields of two cards apart with the tag suffix", () => {
        render(
            <>
                <CardInputTag title="TAG A" tag="a" showTag value={{ valueTID: "TID-A" }} showButton />
                <CardInputTag title="TAG B" tag="b" showTag value={{ valueTID: "TID-B" }} showButton />
            </>
        );

        const [tidA, tidB] = screen.getAllByLabelText("TID");
        expect(tidA).toHaveValue("TID-A");
        expect(tidB).toHaveValue("TID-B");
    });

    it("writes the tag when the user clicks the write button", async () => {
        const user = userEvent.setup();
        const handleClick = vi.fn();
        render(<CardInputTag title="TAG A" showTag value={readTag} handleClick={handleClick} />);

        await user.click(writeButton());

        expect(handleClick).toHaveBeenCalledOnce();
    });

    it.each([
        ["only the TID", { valueTID: "E2003412" }],
        ["only the EPC", { valueEPC: "300833B2" }],
    ])("lets the user write when the reader returned %s", (_, value) => {
        render(<CardInputTag title="TAG A" showTag value={value} />);

        expect(writeButton()).toBeEnabled();
    });

    it("does not let the user write before the reader returns a value", async () => {
        const user = userEvent.setup();
        const handleClick = vi.fn();
        render(<CardInputTag title="TAG A" showTag value={{ valueTID: "", valueEPC: "" }} handleClick={handleClick} />);

        expect(writeButton()).toBeDisabled();
        await user.click(writeButton());

        expect(handleClick).not.toHaveBeenCalled();
    });

    it("has no write button when showButton is true, as its reference doc says", () => {
        render(<CardInputTag title="TAG B" showTag value={readTag} showButton />);

        expect(writeButton()).not.toBeInTheDocument();
    });

    // L'animazione d'ingresso non ha ruolo né testo: la card è il container dell'heading.
    it("fades in when the tag is shown", () => {
        const card = (title) => screen.getByRole("heading", { name: title }).parentElement;
        const { rerender } = render(<CardInputTag title="TAG A" showTag={false} />);
        expect(card("TAG A")).toHaveClass("opacity-0");

        rerender(<CardInputTag title="TAG A" showTag />);
        expect(card("TAG A")).toHaveClass("opacity-100");
        expect(card("TAG A")).not.toHaveClass("delay-200");
    });

    it("fades the TAG B card in after the TAG A card", () => {
        render(<CardInputTag title="TAG B" showTag />);

        expect(screen.getByRole("heading", { name: "TAG B" }).parentElement).toHaveClass("delay-200");
    });
});
