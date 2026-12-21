import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import CardInputRange from "./CardInputRange";

// Una pagina power di una host app che tiene il valore dello slider nel proprio stato, come mostra la documentazione.
const PowerConfig = ({ initial = 20, onChange, ...props }) => {
    const [power, setPower] = useState(initial);
    return (
        <CardInputRange
            minReadingPower={0}
            maxReadingPower={30}
            stepRangePower={1}
            rangeValue={power}
            setRangeValue={(value) => { setPower(value); onChange?.(value); }}
            show
            handleClick={() => {}}
            {...props}
        />
    );
};

const slider = () => screen.getByRole("slider");

describe("CardInputRange", () => {
    it("shows the power slider with the reader's range and the current value", () => {
        render(<PowerConfig initial={20} />);

        expect(screen.getByRole("heading", { name: "Configurazione Potenza" })).toBeInTheDocument();
        expect(slider()).toHaveAttribute("min", "0");
        expect(slider()).toHaveAttribute("max", "30");
        expect(slider()).toHaveAttribute("step", "1");
        expect(slider()).toHaveValue("20");
        expect(screen.getByText("20")).toBeInTheDocument();
    });

    it("reports the power the user moves the slider to as a number", () => {
        const onChange = vi.fn();
        render(<PowerConfig initial={20} onChange={onChange} />);

        // user-event non sa trascinare il thumb di un range: fireEvent invia il change che invierebbe un browser.
        fireEvent.change(slider(), { target: { value: "25" } });

        expect(onChange).toHaveBeenCalledWith(25);
        expect(slider()).toHaveValue("25");
        expect(screen.getByText("25")).toBeInTheDocument();
    });

    it("moves the value tooltip along with the slider", () => {
        render(<PowerConfig initial={15} />);

        expect(screen.getByText("15")).toHaveStyle({ left: "50%" });

        fireEvent.change(slider(), { target: { value: "30" } });

        expect(screen.getByText("30")).toHaveStyle({ left: "100%" });
    });

    it("saves the power the user chose", async () => {
        const user = userEvent.setup();
        const handleClick = vi.fn();
        render(<PowerConfig initial={20} handleClick={handleClick} />);
        fireEvent.change(slider(), { target: { value: "12" } });

        await user.click(screen.getByRole("button", { name: "Salva" }));

        expect(handleClick).toHaveBeenCalledWith(12);
    });

    // L'animazione d'ingresso non ha ruolo né testo: la card è il container dell'heading.
    it("fades in when shown", () => {
        const card = () => screen.getByRole("heading", { name: "Configurazione Potenza" }).parentElement;
        const { rerender } = render(<PowerConfig show={false} />);
        expect(card()).toHaveClass("opacity-0");

        rerender(<PowerConfig show />);
        expect(card()).toHaveClass("opacity-100");
    });
});

describe("CardInputRange - deprecation (ADR 0016)", () => {
    beforeEach(() => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // Il messaggio nomina il componente deprecato, il sostituto e la major che lo rimuove, in qualunque ordine.
    const DEPRECATION = expect.stringMatching(/^(?=.*CardInputRange)(?=.*deprecat)(?=.*\bRangeCard\b)(?=.*1\.0\.0)/);
    const deprecationWarnings = () => console.warn.mock.calls.filter(([first]) => /CardInputRange/.test(first));

    // Il warning esce una volta per caricamento pagina: ogni test carica un modulo nuovo,
    // come farebbe una pagina appena aperta.
    const loadFreshCard = async () => {
        vi.resetModules();
        return (await import("./CardInputRange")).default;
    };

    const props = {
        minReadingPower: 0,
        maxReadingPower: 30,
        stepRangePower: 1,
        rangeValue: 20,
        setRangeValue: () => {},
        show: true,
        handleClick: () => {},
    };

    it("warns exactly once per page load naming RangeCard and 1.0.0, however many times it renders or mounts", async () => {
        const FreshCard = await loadFreshCard();

        const first = render(<FreshCard {...props} />);
        first.rerender(<FreshCard {...props} rangeValue={21} />);
        first.unmount();
        render(<FreshCard {...props} />);

        expect(deprecationWarnings()).toEqual([[DEPRECATION]]);
    });

    it("warns again on the next page load", async () => {
        const FreshCard = await loadFreshCard();
        render(<FreshCard {...props} />);

        expect(deprecationWarnings()).toEqual([[DEPRECATION]]);
    });

    it("still renders the power card while deprecated", async () => {
        const FreshCard = await loadFreshCard();
        render(<FreshCard {...props} />);

        expect(screen.getByRole("heading", { name: "Configurazione Potenza" })).toBeInTheDocument();
        expect(slider()).toHaveValue("20");
    });
});
