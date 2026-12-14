import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SwitchRadio from "./SwitchRadio";

describe("SwitchRadio", () => {
    it("starts off and toggles on each click, reporting the new state (uncontrolled)", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<SwitchRadio onChange={onChange} />);

        const toggle = screen.getByRole("button");
        expect(toggle).toHaveAttribute("aria-pressed", "false");

        await user.click(toggle);
        expect(toggle).toHaveAttribute("aria-pressed", "true");
        expect(onChange).toHaveBeenLastCalledWith(true);

        await user.click(toggle);
        expect(toggle).toHaveAttribute("aria-pressed", "false");
        expect(onChange).toHaveBeenLastCalledWith(false);
    });

    it("toggles without an onChange", async () => {
        const user = userEvent.setup();
        render(<SwitchRadio defaultValue />);

        await user.click(screen.getByRole("button"));

        expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    });

    it("re-seeds its state when defaultValue changes (uncontrolled)", () => {
        const { rerender } = render(<SwitchRadio defaultValue={false} />);

        rerender(<SwitchRadio defaultValue />);

        expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    });

    it("keeps the user's toggle when re-rendered with the same defaultValue (uncontrolled)", async () => {
        const user = userEvent.setup();
        const { rerender } = render(<SwitchRadio defaultValue={false} />);

        await user.click(screen.getByRole("button"));
        rerender(<SwitchRadio defaultValue={false} />);

        expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    });

    it("ignores a defaultValue change while controlled", () => {
        const { rerender } = render(<SwitchRadio value={false} defaultValue={false} />);

        rerender(<SwitchRadio value={false} defaultValue />);

        expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    });

    it("starts again from defaultValue when the parent stops controlling it", async () => {
        const user = userEvent.setup();
        const { rerender } = render(<SwitchRadio defaultValue={false} />);
        await user.click(screen.getByRole("button"));

        rerender(<SwitchRadio value defaultValue={false} />);
        rerender(<SwitchRadio defaultValue={false} />);

        expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    });

    it("shows only the value its parent passes (controlled)", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<SwitchRadio value={false} onChange={onChange} />);

        await user.click(screen.getByRole("button"));

        expect(onChange).toHaveBeenCalledWith(true);
        expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    });

    it("follows the parent's state when the parent stores each change (controlled)", async () => {
        const user = userEvent.setup();
        const Host = () => {
            const [on, setOn] = useState(true);
            return <SwitchRadio value={on} onChange={setOn} />;
        };
        render(<Host />);

        await user.click(screen.getByRole("button"));

        expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    });

    it("does not submit the form it sits in", async () => {
        const user = userEvent.setup();
        const onSubmit = vi.fn((e) => e.preventDefault());
        render(<form onSubmit={onSubmit}><SwitchRadio /></form>);

        await user.click(screen.getByRole("button"));

        expect(onSubmit).not.toHaveBeenCalled();
    });

    it("forwards extra props to its button, so a host app can name it (#141)", () => {
        // Intenzionale (#141): le prop diverse da value/defaultValue/onChange finiscono sul button.
        render(<SwitchRadio aria-label="Email notifications" id="notifications" data-testid="switch" />);

        const toggle = screen.getByRole("button", { name: "Email notifications" });
        expect(toggle).toHaveAttribute("id", "notifications");
        expect(toggle).toHaveAttribute("data-testid", "switch");
    });

    it("keeps its own type, state and toggle over forwarded props (#141)", async () => {
        // Intenzionale (#141): le prop inoltrate non possono sovrascrivere ciò che lo rende uno switch.
        const user = userEvent.setup();
        const onClick = vi.fn();
        render(<SwitchRadio aria-label="Beta" type="submit" aria-pressed="mixed" className="x" onClick={onClick} />);

        const toggle = screen.getByRole("button", { name: "Beta" });
        expect(toggle).toHaveAttribute("type", "button");
        expect(toggle).toHaveAttribute("aria-pressed", "false");
        expect(toggle).not.toHaveClass("x");

        await user.click(toggle);
        expect(toggle).toHaveAttribute("aria-pressed", "true");
    });
});
