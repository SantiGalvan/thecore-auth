import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SingleSelect from "./SingleSelect";

const OPTIONS = ["Morning", "Evening"];

// Una host app che salva la selezione, dato che SingleSelect è controllato.
const Host = ({ onChange = () => {} }) => {
    const [value, setValue] = useState("Morning");
    return (
        <SingleSelect
            options={OPTIONS}
            value={value}
            onChange={(option) => {
                setValue(option);
                onChange(option);
            }}
        />
    );
};

describe("SingleSelect", () => {
    it("shows one button per option", () => {
        render(<SingleSelect options={OPTIONS} value="Morning" onChange={() => {}} />);

        expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(OPTIONS);
    });

    it("renders nothing to pick without options", () => {
        render(<SingleSelect value="" onChange={() => {}} />);

        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("reports the clicked option and highlights the selected one", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<Host onChange={onChange} />);
        expect(screen.getByRole("button", { name: "Morning" })).toHaveClass("bg-blue-500");

        await user.click(screen.getByRole("button", { name: "Evening" }));

        expect(onChange).toHaveBeenCalledWith("Evening");
        expect(screen.getByRole("button", { name: "Evening" })).toHaveClass("bg-blue-500");
        expect(screen.getByRole("button", { name: "Morning" })).not.toHaveClass("bg-blue-500");
    });

    it("tells assistive technology which option is selected (#141)", async () => {
        const user = userEvent.setup();
        render(<Host />);
        expect(screen.getByRole("button", { name: "Morning", pressed: true })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Evening", pressed: false })).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Evening" }));

        expect(screen.getByRole("button", { name: "Morning", pressed: false })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Evening", pressed: true })).toBeInTheDocument();
    });

    it("does not submit the form it sits in (#139)", async () => {
        const user = userEvent.setup();
        const onSubmit = vi.fn((e) => e.preventDefault());
        render(
            <form onSubmit={onSubmit}>
                <SingleSelect options={OPTIONS} value="Morning" onChange={() => {}} />
            </form>
        );

        await user.click(screen.getByRole("button", { name: "Evening" }));

        expect(onSubmit).not.toHaveBeenCalled();
    });
});
