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

    it("has no accessible name a host app could set", () => {
        // Current behavior, intent unclear: #ISSUE_A11Y
        render(<SwitchRadio />);

        expect(screen.getByRole("button")).toHaveAccessibleName("");
    });
});
