import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import InputDate from "./InputDate";

describe("InputDate", () => {
    it("accepts a typed date and reports it through onChange", async () => {
        const user = userEvent.setup();
        const onValue = vi.fn();
        const Host = () => {
            const [value, setValue] = useState("");
            return (
                <InputDate
                    id="check-in"
                    title="Check-in"
                    value={value}
                    onChange={(e) => {
                        setValue(e.target.value);
                        onValue(e.target.value);
                    }}
                />
            );
        };
        render(<Host />);

        const input = screen.getByLabelText("Check-in");
        await user.type(input, "2026-12-03");

        expect(input).toHaveValue("2026-12-03");
        expect(onValue).toHaveBeenLastCalledWith("2026-12-03");
    });

    it("is empty without a value, and passes name and required to the field", () => {
        render(
            <form aria-label="Booking">
                <InputDate id="check-in" name="checkIn" title="Check-in" required onChange={() => {}} />
            </form>
        );

        expect(screen.getByLabelText("Check-in")).toHaveValue("");
        expect(screen.getByLabelText("Check-in")).toBeRequired();
        expect(screen.getByRole("form", { name: "Booking" })).toHaveFormValues({ checkIn: "" });
    });

    it("ignores typing while disabled", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<InputDate id="check-in" title="Check-in" disabled onChange={onChange} />);

        await user.type(screen.getByLabelText("Check-in"), "2026-12-03");

        expect(screen.getByLabelText("Check-in")).toBeDisabled();
        expect(onChange).not.toHaveBeenCalled();
    });

    it("shows its children below the field", () => {
        render(
            <InputDate id="check-in" title="Check-in" onChange={() => {}}>
                <p>Check-in date is required.</p>
            </InputDate>
        );

        expect(screen.getByText("Check-in date is required.")).toBeInTheDocument();
    });

    it("replaces its default classes with the style props", () => {
        render(
            <InputDate
                id="check-in"
                title="Check-in"
                onChange={() => {}}
                containerStyle="box"
                labelStyle="caption"
                inputStyle="field"
            />
        );

        expect(screen.getByText("Check-in")).toHaveAttribute("class", "caption");
        expect(screen.getByLabelText("Check-in")).toHaveAttribute("class", "field");
        expect(screen.getByText("Check-in").parentElement).toHaveAttribute("class", "box");
    });
});
