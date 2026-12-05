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

        it("shows a plain string pending message as the toast title", async () => {
            let toast;
            const Probe = () => { toast = useToast(); return <Toaster />; };
            render(<Probe />);

            // Intended (#134): a plain string message is the toast title, as in the README example.
            act(() => { toast.promise(new Promise(() => {}), { ...MESSAGES, loading: "Saving..." }); });

            expect(await screen.findByText("Saving...")).toBeInTheDocument();
            expect(toastOf("Saving...")).toHaveAttribute("data-state", "loading");
        });

        it.each([
            ["success", (s) => s.resolve("ok"), "Done!"],
            ["error", (s) => s.reject(new Error("offline")), "Failed"],
        ])("shows a plain string %s message as the final toast title", async (state, finish, title) => {
            let toast;
            let returned;
            const Probe = () => { toast = useToast(); return <Toaster />; };
            render(<Probe />);

            // Intended (#134): the README example passes strings for every message.
            act(() => {
                returned = toast.promise(new Promise((resolve, reject) => {
                    settle.resolve = resolve;
                    settle.reject = reject;
                }), { loading: "Loading...", success: "Done!", error: "Failed" });
                returned.catch(() => {});
            });
            expect(await screen.findByText("Loading...")).toBeInTheDocument();

            await act(async () => finish(settle));

            expect(await screen.findByText(title)).toBeInTheDocument();
            expect(toastOf(title)).toHaveAttribute("data-state", state);
        });

        it.each([
            ["success", (s) => s.resolve("report.pdf"), "Saved report.pdf"],
            ["error", (s) => s.reject(new Error("offline")), "Not saved: offline"],
        ])("shows the string returned by the %s function as the final toast title", async (state, finish, title) => {
            let toast;
            const Probe = () => { toast = useToast(); return <Toaster />; };
            render(<Probe />);

            // Intended (#134): the outcome reaches the function, its string becomes the title.
            act(() => {
                toast.promise(new Promise((resolve, reject) => {
                    settle.resolve = resolve;
                    settle.reject = reject;
                }), {
                    loading: "Saving...",
                    success: (name) => `Saved ${name}`,
                    error: (err) => `Not saved: ${err.message}`,
                }).catch(() => {});
            });
            expect(await screen.findByText("Saving...")).toBeInTheDocument();

            await act(async () => finish(settle));

            expect(await screen.findByText(title)).toBeInTheDocument();
            expect(toastOf(title)).toHaveAttribute("data-state", state);
        });

        it("still shows the object a success function returns", async () => {
            let toast;
            const Probe = () => { toast = useToast(); return <Toaster />; };
            render(<Probe />);

            act(() => {
                toast.promise(new Promise((resolve) => { settle.resolve = resolve; }), {
                    ...MESSAGES,
                    success: (name) => ({ title: "Saved", description: `${name} is on the server.` }),
                });
            });
            await screen.findByText("Saving");

            await act(async () => settle.resolve("report.pdf"));

            expect(await screen.findByText("report.pdf is on the server.")).toBeInTheDocument();
            expect(toastOf("Saved")).toHaveAttribute("data-state", "success");
        });
    });
});
