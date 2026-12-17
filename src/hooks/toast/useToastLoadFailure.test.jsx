import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import { stubResizeObserver } from "../../test/hostPage.js";

// La libreria dei toast non si carica finché `failures` è positivo: la factory che lancia fa rifiutare
// l'import dinamico, come un chunk che la rete non consegna.
const fakes = { failures: 0 };

const flakySileo = async (importOriginal) => {
    if (fakes.failures > 0) {
        fakes.failures -= 1;
        throw new Error("chunk not delivered");
    }
    return importOriginal();
};

describe("useToast when the toast library cannot be loaded", () => {
    let warn;
    let toast;

    // Moduli e mock nuovi a ogni test: il caricamento riuscito di un test resterebbe in cache per il
    // successivo, e vi.resetModules() da solo non svuota la cache dei moduli mockati.
    beforeEach(async () => {
        vi.resetModules();
        vi.doMock("sileo", flakySileo);
        fakes.failures = 1;
        stubResizeObserver();
        warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { useToast } = await import("./useToast");
        const { result } = renderHook(() => useToast());
        toast = () => result.current;
    });

    afterEach(async () => {
        fakes.failures = 0;
        const { sileo } = await import("sileo");
        act(() => sileo.clear());
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("logs exactly one warning for the toasts the failed load drops", async () => {
        act(() => {
            expect(toast().success("Saved")).toBeUndefined();
            toast().error("Not saved");
        });

        await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
        expect(warn.mock.calls[0][0]).toMatch(/toast/i);

        // Anche a libreria caricata, i toast persi non ricompaiono.
        fakes.failures = 0;
        const { Toaster } = await import("sileo");
        render(<Toaster />);
        expect(screen.queryByText("Saved")).not.toBeInTheDocument();
        expect(screen.queryByText("Not saved")).not.toBeInTheDocument();
    });

    it("tries to load the library again on the next toast, and shows it", async () => {
        act(() => { toast().info("Lost"); });
        await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));

        act(() => { toast().info("Heads up"); });
        const { Toaster } = await import("sileo");
        render(<Toaster />);

        expect(await screen.findByText("Heads up")).toBeInTheDocument();
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["resolves", () => Promise.resolve("ok"), (p) => expect(p).resolves.toBe("ok")],
        ["rejects", () => Promise.reject(new Error("offline")), (p) => expect(p).rejects.toThrow("offline")],
        ["resolves, from a function", () => () => Promise.resolve("ok"), (p) => expect(p).resolves.toBe("ok")],
    ])("keeps the promise outcome when its toast cannot be shown (%s)", async (_case, task, check) => {
        const returned = toast().promise(task(), { loading: "Saving", success: "Saved", error: "Failed" });

        await check(returned);
        expect(warn).toHaveBeenCalledTimes(1);
    });
});
