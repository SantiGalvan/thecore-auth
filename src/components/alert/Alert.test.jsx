import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Alert from "./Alert";

// AlertContext e ConfigContext mockati tramite i loro hook (seam S3): il banner segnala la chiusura
// tramite closeAlert e resta montato, come quando una host app lo renderizza da solo.
const fakes = vi.hoisted(() => ({ closeAlert: null }));

vi.mock("../../contexts/alert/AlertContext", () => ({
    useAlert: () => ({
        messageAlert: "Saved",
        typeAlert: "success",
        alertConfig: {
            success: {
                bgColor: "bg-success",
                textColor: "text-success-text",
                buttonBg: "bg-success",
                hoverBg: "hover:bg-success-hover",
                focusRing: "focus:ring-success-progress",
                progressColor: "bg-success-progress",
            },
        },
        getIcon: () => <svg role="img" aria-label="Success icon" />,
        closeAlert: fakes.closeAlert,
    }),
}));

vi.mock("../../contexts/config/ConfigContext", () => ({
    useConfig: () => ({ alertTimeout: 1000 }),
}));

// La progress bar non ha ruolo né testo: è l'unico elemento dimensionato inline.
const progressWidth = (container) => container.querySelector("[style]").style.width;
const advance = (ms) => act(() => vi.advanceTimersByTime(ms));

describe("Alert", () => {
    beforeEach(() => {
        fakes.closeAlert = vi.fn();
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("shows the message, the type's icon and colors", () => {
        render(<Alert />);

        const alert = screen.getByRole("alert");
        expect(alert).toHaveTextContent("Saved");
        expect(alert).toHaveClass("bg-success", "text-success-text");
        expect(screen.getByRole("img", { name: "Success icon" })).toBeInTheDocument();
    });

    it("fills its progress bar over the alert timeout, then stops", () => {
        const { container } = render(<Alert />);
        expect(progressWidth(container)).toBe("0%");

        advance(500);
        expect(progressWidth(container)).toBe("50%");

        advance(500);
        expect(progressWidth(container)).toBe("100%");

        advance(500);
        expect(progressWidth(container)).toBe("100%");
    });

    it("asks to close once the alert timeout has passed", () => {
        render(<Alert />);

        advance(999);
        expect(fakes.closeAlert).not.toHaveBeenCalled();

        advance(1);
        expect(fakes.closeAlert).toHaveBeenCalledTimes(1);
    });

    it("asks to close when the user presses the close button", async () => {
        // L'Alert si monta sul fake clock, fermo: il suo alertTimeout di 1000 ms non può scattare anche se il
        // click è lento sotto carico (#366). Solo dopo si passa ai timer reali, che servono a user-event.
        render(<Alert />);
        vi.useRealTimers();
        const user = userEvent.setup();

        await user.click(screen.getByRole("button", { name: "Close" }));

        expect(fakes.closeAlert).toHaveBeenCalledTimes(1);
    });

    it("stops its timers when it is removed", () => {
        const { unmount } = render(<Alert />);

        unmount();
        advance(2000);

        expect(fakes.closeAlert).not.toHaveBeenCalled();
    });
});
