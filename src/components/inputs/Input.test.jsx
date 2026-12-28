import { createRef, useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Input from "./Input";
import InputLabel from "./InputLabel";

// Un campo di una host app: la label è legata all'input tramite id, il valore vive nello stato della host app.
const Field = ({ onValue = () => {}, ...props }) => {
    const [value, setValue] = useState("");
    return (
        <>
            <InputLabel label="Email" labelId="email" />
            <Input
                inputId="email"
                inputValue={value}
                inputChange={(e) => {
                    setValue(e.target.value);
                    onValue(e.target.value);
                }}
                {...props}
            />
        </>
    );
};

describe("Input", () => {
    it("accepts typing and reports each value through inputChange", async () => {
        const user = userEvent.setup();
        const onValue = vi.fn();
        render(<Field onValue={onValue} inputPlaceholder="you@example.com" />);

        const input = screen.getByLabelText("Email");
        expect(input).toHaveAttribute("placeholder", "you@example.com");
        await user.type(input, "ann");

        expect(input).toHaveValue("ann");
        expect(onValue).toHaveBeenLastCalledWith("ann");
    });

    it("is required unless inputRequired is false", () => {
        const { rerender } = render(<Input inputValue="" inputChange={() => {}} />);
        expect(screen.getByRole("textbox")).toBeRequired();

        rerender(<Input inputValue="" inputChange={() => {}} inputRequired={false} />);
        expect(screen.getByRole("textbox")).not.toBeRequired();
    });

    it("keeps an allowed type and falls back to text for any other", () => {
        const { rerender } = render(<Field inputType="password" />);
        expect(screen.getByLabelText("Email")).toHaveAttribute("type", "password");

        rerender(<Field inputType="number" />);
        expect(screen.getByLabelText("Email")).toHaveAttribute("type", "text");
    });

    it("ignores typing while disabled", async () => {
        const user = userEvent.setup();
        const onValue = vi.fn();
        render(<Field onValue={onValue} disabled />);

        await user.type(screen.getByLabelText("Email"), "ann");

        expect(screen.getByLabelText("Email")).toBeDisabled();
        expect(onValue).not.toHaveBeenCalled();
    });

    it("carries its name into form submission", () => {
        render(
            <form aria-label="Login">
                <Input inputName="email" inputValue="ann@example.com" inputChange={() => {}} />
            </form>
        );

        expect(screen.getByRole("form", { name: "Login" })).toHaveFormValues({ email: "ann@example.com" });
    });

    it("focuses itself on mount with autoFocus", () => {
        render(<Input autoFocus inputValue="" inputChange={() => {}} />);

        expect(screen.getByRole("textbox")).toHaveFocus();
    });

    it("gives the field its autofill and typing hints and its ref", () => {
        const ref = createRef();
        render(<Input autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputRef={ref} inputValue="" inputChange={() => {}} />);

        const input = screen.getByRole("textbox");
        expect(input).toHaveAttribute("autocomplete", "username");
        expect(input).toHaveAttribute("autocapitalize", "none");
        expect(input).toHaveAttribute("autocorrect", "off");
        expect(input).toHaveAttribute("spellcheck", "false");
        expect(ref.current).toBe(input);
    });

    it("renders no autofill nor typing hint without those props", () => {
        render(<Input inputValue="" inputChange={() => {}} />);

        const input = screen.getByRole("textbox");
        expect(input).not.toHaveAttribute("autocomplete");
        expect(input).not.toHaveAttribute("autocapitalize");
        expect(input).not.toHaveAttribute("autocorrect");
        expect(input).not.toHaveAttribute("spellcheck");
    });

    it("appends inputStyle to its default classes, and overrideStyle replaces them", () => {
        const { rerender } = render(<Input inputStyle="font-mono" inputValue="" inputChange={() => {}} />);
        expect(screen.getByRole("textbox")).toHaveClass("bg-input-bg", "font-mono");

        rerender(<Input overrideStyle="custom" inputValue="" inputChange={() => {}} />);
        expect(screen.getByRole("textbox")).toHaveAttribute("class", "custom");
    });

    it("adds no stray class when inputStyle is omitted (#138)", () => {
        render(<Input inputValue="" inputChange={() => {}} />);

        expect(screen.getByRole("textbox")).not.toHaveClass("undefined");
    });
});
