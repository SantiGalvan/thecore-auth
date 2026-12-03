import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { sileo, Toaster } from "sileo";
import { useToast } from "./useToast";
import { stubResizeObserver } from "../../test/hostPage.js";

// The real Sileo toaster renders the toasts, as DefaultLayout mounts it in a host app.
const toastOf = (title) => screen.getByText(title).closest("[data-sileo-toast]");

const MESSAGES = {
    loading: { title: "Saving" },
    success: { title: "Saved", description: "Your changes were saved." },
    error: { title: "Not saved", description: "Try again." },
};

// How the test settles the promise the page shows: reset before each test.
const settle = {};

// A host app page giving feedback through the hook.
const Page = ({ onPromise }) => {
    const toast = useToast();
    return (
        <>
            <Toaster />
            <button onClick={() => toast.success("Deleted", "The item was removed.")}>Success</button>
            <button onClick={() => toast.error("Delete failed", "The item could not be removed.")}>Error</button>
            <button onClick={() => toast.info("Heads up", "A new version is out.")}>Info</button>
            <button onClick={() => toast.warning("Careful", "Disk almost full.")}>Warning</button>
            <button onClick={() => onPromise(toast.promise(new Promise((resolve, reject) => {
                settle.resolve = resolve;
                settle.reject = reject;
            }), MESSAGES))}>Save</button>
        </>
    );
};

describe("useToast", () => {
    let user;

    beforeEach(() => {
        user = userEvent.setup();
        settle.resolve = undefined;
        settle.reject = undefined;
        stubResizeObserver();
    });

    afterEach(() => {
        act(() => sileo.clear());
        vi.unstubAllGlobals();
    });

    it.each([
        ["Success", "Deleted", "The item was removed.", "success"],
        ["Error", "Delete failed", "The item could not be removed.", "error"],
        ["Info", "Heads up", "A new version is out.", "info"],
        ["Warning", "Careful", "Disk almost full.", "warning"],
    ])("%s shows a toast with its title and description", async (button, title, description, state) => {
        render(<Page />);

        await user.click(screen.getByRole("button", { name: button }));

        expect(await screen.findByText(title)).toBeInTheDocument();
        expect(toastOf(title)).toHaveAttribute("data-state", state);
        expect(screen.getByText(description)).toBeInTheDocument();
    });

    describe("promise", () => {
        it("shows a pending toast that turns into the success toast", async () => {
            let returned;
            render(<Page onPromise={(p) => { returned = p; }} />);

            await user.click(screen.getByRole("button", { name: "Save" }));
            expect(await screen.findByText("Saving")).toBeInTheDocument();
            expect(toastOf("Saving")).toHaveAttribute("data-state", "loading");

            await act(async () => settle.resolve("ok"));

            expect(await screen.findByText("Saved")).toBeInTheDocument();
            expect(toastOf("Saved")).toHaveAttribute("data-state", "success");
            expect(screen.getByText("Your changes were saved.")).toBeInTheDocument();
            await expect(returned).resolves.toBe("ok");
        });

        it("shows a pending toast that turns into the error toast", async () => {
            let returned;
            render(<Page onPromise={(p) => { returned = p; returned.catch(() => {}); }} />);

            await user.click(screen.getByRole("button", { name: "Save" }));
            expect(await screen.findByText("Saving")).toBeInTheDocument();

            await act(async () => settle.reject(new Error("offline")));

            expect(await screen.findByText("Not saved")).toBeInTheDocument();
            expect(toastOf("Not saved")).toHaveAttribute("data-state", "error");
            expect(screen.getByText("Try again.")).toBeInTheDocument();
            await expect(returned).rejects.toThrow("offline");
        });

        it("shows Sileo's own loading label when the pending message is a plain string", async () => {
            let toast;
            const Probe = () => { toast = useToast(); return <Toaster />; };
            render(<Probe />);

            // Current behavior, intent unclear: #134 — the useToast docs pass strings.
            act(() => { toast.promise(new Promise(() => {}), { ...MESSAGES, loading: "Saving..." }); });

            expect(await screen.findByText("loading")).toBeInTheDocument();
            expect(screen.queryByText("Saving...")).not.toBeInTheDocument();
        });
    });
});
