import { useRef } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useClickOutside } from "./useClickOutside";

// Un pannello di una host app che segnala i click al di fuori di sé.
const Panel = ({ onOutside, attach = true }) => {
    const ref = useRef(null);
    useClickOutside(ref, onOutside);
    return (
        <>
            <button type="button">Outside</button>
            {attach
                ? <div ref={ref}><button type="button">Inside</button></div>
                : <button type="button">Inside</button>}
        </>
    );
};

describe("useClickOutside", () => {
    it("calls back on a click outside the element, not on one inside it", async () => {
        const user = userEvent.setup();
        const onOutside = vi.fn();
        render(<Panel onOutside={onOutside} />);

        await user.click(screen.getByRole("button", { name: "Inside" }));
        expect(onOutside).not.toHaveBeenCalled();

        await user.click(screen.getByRole("button", { name: "Outside" }));
        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it("calls back as the press starts, before the click completes", async () => {
        const user = userEvent.setup();
        const onOutside = vi.fn();
        render(<Panel onOutside={onOutside} />);

        await user.pointer({ keys: "[MouseLeft>]", target: screen.getByRole("button", { name: "Outside" }) });

        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it("never calls back while the ref points to no element", async () => {
        const user = userEvent.setup();
        const onOutside = vi.fn();
        render(<Panel onOutside={onOutside} attach={false} />);

        await user.click(screen.getByRole("button", { name: "Outside" }));

        expect(onOutside).not.toHaveBeenCalled();
    });

    it("stops listening once its component unmounts", async () => {
        const user = userEvent.setup();
        const onOutside = vi.fn();
        const { unmount } = render(<Panel onOutside={onOutside} />);

        unmount();
        await user.click(document.body);

        expect(onOutside).not.toHaveBeenCalled();
    });

    it("calls the latest callback after a re-render", async () => {
        const user = userEvent.setup();
        const first = vi.fn();
        const second = vi.fn();
        const { rerender } = render(<Panel onOutside={first} />);

        rerender(<Panel onOutside={second} />);
        await user.click(screen.getByRole("button", { name: "Outside" }));

        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledTimes(1);
    });
});
