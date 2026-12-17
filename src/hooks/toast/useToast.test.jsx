import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { sileo, Toaster } from "sileo";
import { useToast } from "./useToast";
import { stubResizeObserver } from "../../test/hostPage.js";

// Il vero toaster Sileo renderizza i toast, come lo monta DefaultLayout in una host app.
const toastOf = (title) => screen.getByText(title).closest("[data-sileo-toast]");

const MESSAGES = {
    loading: { title: "Saving" },
    success: { title: "Saved", description: "Your changes were saved." },
    error: { title: "Not saved", description: "Try again." },
};

// Come il test risolve la promise che la pagina mostra: azzerato prima di ogni test.
const settle = {};

// Una promise che il test risolve tramite `settle`.
const pendingPromise = () => new Promise((resolve, reject) => {
    settle.resolve = resolve;
    settle.reject = reject;
});

// Renderizza il toaster e restituisce un getter per l'hook che terrebbe un componente di una host app.
const renderHookWithToaster = () => {
    const ToasterWrapper = ({ children }) => <>{children}<Toaster /></>;
    const { result } = renderHook(() => useToast(), { wrapper: ToasterWrapper });
    return () => result.current;
};

// Una pagina di una host app che dà feedback tramite l'hook.
const Page = ({ onPromise }) => {
    const toast = useToast();
    return (
        <>
            <Toaster />
            <button onClick={() => toast.success("Deleted", "The item was removed.")}>Success</button>
            <button onClick={() => toast.error("Delete failed", "The item could not be removed.")}>Error</button>
            <button onClick={() => toast.info("Heads up", "A new version is out.")}>Info</button>
            <button onClick={() => toast.warning("Careful", "Disk almost full.")}>Warning</button>
            <button onClick={() => onPromise(toast.promise(pendingPromise(), MESSAGES))}>Save</button>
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

    it("returns nothing from success, error, info and warning", async () => {
        const toast = renderHookWithToaster();

        act(() => {
            expect(toast().success("Deleted")).toBeUndefined();
            expect(toast().error("Delete failed")).toBeUndefined();
            expect(toast().info("Heads up")).toBeUndefined();
            expect(toast().warning("Careful")).toBeUndefined();
        });

        expect(await screen.findByText("Careful")).toBeInTheDocument();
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

        it("accepts a function that returns the promise, and settles with its outcome", async () => {
            const toast = renderHookWithToaster();
            let returned;

            act(() => { returned = toast().promise(() => pendingPromise(), MESSAGES); });
            expect(await screen.findByText("Saving")).toBeInTheDocument();

            await act(async () => settle.resolve("ok"));

            expect(await screen.findByText("Saved")).toBeInTheDocument();
            await expect(returned).resolves.toBe("ok");
        });

        it("shows a plain string pending message as the toast title", async () => {
            const toast = renderHookWithToaster();

            // Intenzionale (#134): un messaggio stringa semplice è il titolo del toast, come nell'esempio del README.
            act(() => { toast().promise(new Promise(() => {}), { ...MESSAGES, loading: "Saving..." }); });

            expect(await screen.findByText("Saving...")).toBeInTheDocument();
            expect(toastOf("Saving...")).toHaveAttribute("data-state", "loading");
        });

        it.each([
            ["success", (s) => s.resolve("ok"), "Done!"],
            ["error", (s) => s.reject(new Error("offline")), "Failed"],
        ])("shows a plain string %s message as the final toast title", async (state, finish, title) => {
            const toast = renderHookWithToaster();
            let returned;

            // Intenzionale (#134): l'esempio del README passa stringhe per ogni messaggio.
            act(() => {
                returned = toast().promise(pendingPromise(), { loading: "Loading...", success: "Done!", error: "Failed" });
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
            const toast = renderHookWithToaster();

            // Intenzionale (#134): l'esito arriva alla funzione, la sua stringa diventa il titolo.
            act(() => {
                toast().promise(pendingPromise(), {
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
            const toast = renderHookWithToaster();

            act(() => {
                toast().promise(pendingPromise(), {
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
