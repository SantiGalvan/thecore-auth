import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import CardInputRange from "./CardInputRange";

// A host app power page that keeps the slider value in its own state, as the docs show.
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

        // user-event cannot drag a range thumb: fireEvent sends the change a browser sends.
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

    // The entrance animation has no role or text: the card is the heading's container.
    it("fades in when shown", () => {
        const card = () => screen.getByRole("heading", { name: "Configurazione Potenza" }).parentElement;
        const { rerender } = render(<PowerConfig show={false} />);
        expect(card()).toHaveClass("opacity-0");

        rerender(<PowerConfig show />);
        expect(card()).toHaveClass("opacity-100");
    });
});
