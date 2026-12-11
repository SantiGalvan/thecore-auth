import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import InputStartEndDate from "./InputStartEndDate";

// Una host app che tiene entrambe le date in un oggetto, distinte dai name dei campi.
const Host = ({ onValues = () => {}, ...props }) => {
    const [range, setRange] = useState({ start: "", end: "" });
    return (
        <InputStartEndDate
            startId="start"
            endId="end"
            startName="start"
            endName="end"
            startTitle="From"
            endTitle="To"
            startValue={range.start}
            endValue={range.end}
            onChange={(e) => {
                const next = { ...range, [e.target.name]: e.target.value };
                setRange(next);
                onValues(next);
            }}
            {...props}
        />
    );
};

describe("InputStartEndDate", () => {
    it("accepts a start and an end date through one shared onChange", async () => {
        const user = userEvent.setup();
        const onValues = vi.fn();
        render(<Host onValues={onValues} />);

        await user.type(screen.getByLabelText("From"), "2026-12-01");
        await user.type(screen.getByLabelText("To"), "2026-12-24");

        expect(screen.getByLabelText("From")).toHaveValue("2026-12-01");
        expect(screen.getByLabelText("To")).toHaveValue("2026-12-24");
        expect(onValues).toHaveBeenLastCalledWith({ start: "2026-12-01", end: "2026-12-24" });
    });

    it("disables and requires both fields together", () => {
        render(<Host disabled required />);

        for (const label of ["From", "To"]) {
            expect(screen.getByLabelText(label)).toBeDisabled();
            expect(screen.getByLabelText(label)).toBeRequired();
        }
    });

    it("shows dateError and its children", () => {
        render(<Host dateError="The end date is before the start date.">
            <button type="button">Clear</button>
        </Host>);

        expect(screen.getByText("The end date is before the start date.")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Clear" })).toBeInTheDocument();
    });

    it("shows only the start date when endDateShow is false, without its dateError", () => {
        render(<Host endDateShow={false} dateError="The end date is before the start date." />);

        expect(screen.getByLabelText("From")).toBeInTheDocument();
        expect(screen.queryByLabelText("To")).not.toBeInTheDocument();
        expect(screen.queryByText("The end date is before the start date.")).not.toBeInTheDocument();
    });

    it("passes its style props to the wrapper and to each date field", () => {
        render(<Host containerStyle="range" startContainerStyle="from-box" endContainerStyle="to-box"
            startStyle="from-field" endStyle="to-field" labelStyle="caption" />);

        expect(screen.getByLabelText("From")).toHaveAttribute("class", "from-field");
        expect(screen.getByLabelText("To")).toHaveAttribute("class", "to-field");
        expect(screen.getByText("From")).toHaveAttribute("class", "caption");
        expect(screen.getByText("To")).toHaveAttribute("class", "caption");
        expect(screen.getByText("From").closest(".from-box")).not.toBeNull();
        expect(screen.getByText("To").closest(".to-box")).not.toBeNull();
        expect(screen.getByText("From").closest(".range")).not.toBeNull();
    });
});
