import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import RangeCard from "./RangeCard";

// Una host app che tiene il valore nel proprio stato: RangeCard è controllato.
const Setting = ({ initial = 40, onChange, ...props }) => {
    const [value, setValue] = useState(initial);
    return (
        <RangeCard
            title="Luminosità"
            min={10}
            max={90}
            step={5}
            value={value}
            onChange={(next) => { setValue(next); onChange?.(next); }}
            onSave={() => {}}
            show
            {...props}
        />
    );
};

const slider = () => screen.getByRole("slider");

describe("RangeCard", () => {
    it("shows the title, the bounds and the current value of the setting", () => {
        render(<RangeCard title="Luminosità" min={10} max={90} step={5} value={40} onChange={() => {}} onSave={() => {}} show />);

        expect(screen.getByRole("heading", { name: "Luminosità" })).toBeInTheDocument();
        expect(slider()).toHaveAttribute("min", "10");
        expect(slider()).toHaveAttribute("max", "90");
        expect(slider()).toHaveAttribute("step", "5");
        expect(slider()).toHaveValue("40");
        expect(screen.getByText("40")).toBeInTheDocument();
    });

    it("reports the value the user moves the slider to as a number", () => {
        const onChange = vi.fn();
        render(<Setting initial={40} onChange={onChange} />);

        // user-event non sa trascinare il thumb di un range: fireEvent invia il change che invierebbe un browser.
        fireEvent.change(slider(), { target: { value: "65" } });

        expect(onChange).toHaveBeenCalledWith(65);
        expect(slider()).toHaveValue("65");
    });

    it("shows the current value above the slider thumb", () => {
        render(<Setting initial={50} />);

        expect(screen.getByText("50")).toHaveStyle({ left: "50%" });

        fireEvent.change(slider(), { target: { value: "90" } });

        expect(screen.getByText("90")).toHaveStyle({ left: "100%" });
    });

    it("saves the value the user chose", async () => {
        const user = userEvent.setup();
        const onSave = vi.fn();
        render(<Setting initial={40} onSave={onSave} />);
        fireEvent.change(slider(), { target: { value: "25" } });

        await user.click(screen.getByRole("button", { name: "Salva" }));

        expect(onSave).toHaveBeenCalledWith(25);
    });

    it("labels the save button with the text the host app passes", async () => {
        const user = userEvent.setup();
        const onSave = vi.fn();
        render(<Setting initial={40} onSave={onSave} saveLabel="Save" />);

        await user.click(screen.getByRole("button", { name: "Save" }));

        expect(onSave).toHaveBeenCalledWith(40);
        expect(screen.queryByRole("button", { name: "Salva" })).not.toBeInTheDocument();
    });

    // L'animazione d'ingresso non ha ruolo né testo: la card è il container dell'heading.
    it("fades in when shown", () => {
        const card = () => screen.getByRole("heading", { name: "Luminosità" }).parentElement;
        const { rerender } = render(<Setting show={false} />);
        expect(card()).toHaveClass("opacity-0");

        rerender(<Setting show />);
        expect(card()).toHaveClass("opacity-100");
    });

    it("gives the slider the id the host app passes, so a label can point at it", () => {
        render(
            <>
                <label htmlFor="brightness">Luminosità schermo</label>
                <Setting id="brightness" />
            </>
        );

        expect(screen.getByLabelText("Luminosità schermo")).toBe(slider());
    });
});
