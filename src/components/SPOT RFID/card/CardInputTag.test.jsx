import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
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

describe("CardInputTag - deprecation (ADR 0016)", () => {
    beforeEach(() => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // Il messaggio nomina il componente deprecato, la major che lo rimuove e dove copiarlo, in qualunque ordine.
    const DEPRECATION = expect.stringMatching(/^(?=.*\[CardInputTag\])(?=.*deprecat)(?=.*1\.0\.0)(?=.*copia)(?=.*@dev\/spot-rfid)/);
    const deprecationWarnings = () => console.warn.mock.calls.filter(([first]) => /\[CardInputTag\]/.test(first));

    // Il warning esce una volta per caricamento pagina: ogni test carica un modulo nuovo,
    // come farebbe una pagina appena aperta.
    const loadFreshCard = async () => {
        vi.resetModules();
        return (await import("./CardInputTag")).default;
    };

    it("warns exactly once per page load naming 1.0.0 and @dev/spot-rfid, however many times it renders or mounts", async () => {
        const FreshCard = await loadFreshCard();

        const first = render(<FreshCard title="TAG A" tag="a" showTag value={readTag} />);
        first.rerender(<FreshCard title="TAG A" tag="a" showTag />);
        first.unmount();
        render(<><FreshCard title="TAG A" tag="a" showTag /><FreshCard title="TAG B" tag="b" showTag /></>);

        expect(deprecationWarnings()).toEqual([[DEPRECATION]]);
    });

    it("warns again on the next page load", async () => {
        const FreshCard = await loadFreshCard();
        render(<FreshCard title="TAG A" showTag />);

        expect(deprecationWarnings()).toEqual([[DEPRECATION]]);
    });

    // CardInputTag renderizza InputGroup: chi copia la card deve copiare anche l'input, quindi la pagina
    // riceve entrambi i warning (scelta voluta, vedi changelog #459).
    it("also logs the InputGroup warning, since copying the card means copying InputGroup too", async () => {
        const FreshCard = await loadFreshCard();
        render(<FreshCard title="TAG A" tag="a" showTag value={readTag} />);

        const inputGroupWarnings = console.warn.mock.calls.filter(([first]) => /\[InputGroup\]/.test(first));
        expect(inputGroupWarnings).toHaveLength(1);
    });

    it("still renders the tag card while deprecated", async () => {
        const FreshCard = await loadFreshCard();
        render(<FreshCard title="TAG A" tag="a" showTag value={readTag} />);

        expect(screen.getByRole("heading", { name: "TAG A" })).toBeInTheDocument();
        expect(screen.getByLabelText("TID")).toHaveValue(readTag.valueTID);
        expect(writeButton()).toBeEnabled();
    });
});
