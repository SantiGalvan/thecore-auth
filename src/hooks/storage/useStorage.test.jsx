import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useStorage } from "./useStorage";

describe("useStorage", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("read", () => {
        it("returns the stored value parsed from JSON", () => {
            localStorage.setItem("theme", JSON.stringify({ mode: "dark" }));

            const { result } = renderHook(() => useStorage({ mode: "light" }, "theme"));

            expect(result.current[0]).toEqual({ mode: "dark" });
        });

        it("returns the initial value and stores it when the key is missing", () => {
            const { result } = renderHook(() => useStorage(["a"], "list"));

            expect(result.current[0]).toEqual(["a"]);
            expect(localStorage.getItem("list")).toBe('["a"]');
        });

        it("returns the initial value when the stored value is not valid JSON", () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            localStorage.setItem("theme", "{not json");

            const { result } = renderHook(() => useStorage("light", "theme"));

            expect(result.current[0]).toBe("light");
            expect(console.error).toHaveBeenCalledWith(
                "Errore nel recupero dal localStorage:",
                expect.any(SyntaxError),
            );
            // Il valore illeggibile resta al suo posto, non viene sostituito dal valore iniziale.
            expect(localStorage.getItem("theme")).toBe("{not json");
        });

        it("returns the initial value when localStorage cannot be read", () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
                throw new Error("SecurityError");
            });

            const { result } = renderHook(() => useStorage("light", "theme"));

            expect(result.current[0]).toBe("light");
            expect(console.error).toHaveBeenCalledWith(
                "Errore nel recupero dal localStorage:",
                expect.objectContaining({ message: "SecurityError" }),
            );
        });
    });

    describe("write", () => {
        it("updates the state and stores the new value", () => {
            const { result } = renderHook(() => useStorage(0, "counter"));

            act(() => result.current[1](5));

            expect(result.current[0]).toBe(5);
            expect(localStorage.getItem("counter")).toBe("5");
        });

        it("accepts an updater function that receives the previous value", () => {
            const { result } = renderHook(() => useStorage(1, "counter"));

            act(() => result.current[1]((prev) => prev + 1));
            act(() => result.current[1]((prev) => prev * 10));

            expect(result.current[0]).toBe(20);
            expect(localStorage.getItem("counter")).toBe("20");
        });

        it("keeps the new value without throwing when localStorage cannot be written (#113)", () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            const { result } = renderHook(() => useStorage(0, "counter"));
            vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new DOMException("Quota exceeded", "QuotaExceededError");
            });

            expect(() => act(() => result.current[1](5))).not.toThrow();
            expect(result.current[0]).toBe(5);
            expect(console.error).toHaveBeenCalledWith(
                "Errore nel salvataggio nel localStorage:",
                expect.objectContaining({ name: "QuotaExceededError" }),
            );
        });

        it("keeps the setter and remove across renders, like useState's setter", () => {
            // Intenzionale (#116): le host app le elencano come dipendenze degli effect senza rieseguire gli effect.
            const { result, rerender } = renderHook(() => useStorage(0, "counter"));
            const [, firstSetter, firstRemove] = result.current;

            rerender();

            expect(result.current[1]).toBe(firstSetter);
            expect(result.current[2]).toBe(firstRemove);
        });

        it("writes to and removes the new key after the key changes", () => {
            // Intenzionale (#116): le funzioni stabili seguono la key corrente.
            const { result, rerender } = renderHook(({ itemKey }) => useStorage(0, itemKey), {
                initialProps: { itemKey: "first" },
            });

            rerender({ itemKey: "second" });
            act(() => result.current[1](5));

            expect(localStorage.getItem("second")).toBe("5");
            expect(localStorage.getItem("first")).toBe("0");

            act(() => result.current[2]());

            expect(localStorage.getItem("second")).toBeNull();
            expect(localStorage.getItem("first")).toBe("0");
        });

        it("keeps the written value across a remount", () => {
            const first = renderHook(() => useStorage("light", "theme"));
            act(() => first.result.current[1]("dark"));
            first.unmount();

            const { result } = renderHook(() => useStorage("light", "theme"));

            expect(result.current[0]).toBe("dark");
        });
    });

    describe("remove", () => {
        it("removes only its own key and resets the state to the initial value", () => {
            localStorage.setItem("other", "1");
            const { result } = renderHook(() => useStorage("light", "theme"));
            act(() => result.current[1]("dark"));

            act(() => result.current[2]());

            expect(result.current[0]).toBe("light");
            expect(localStorage.getItem("theme")).toBeNull();
            expect(localStorage.getItem("other")).toBe("1");
        });

        it("resets to the latest initial value while staying the same function", () => {
            // Intenzionale (#116): un valore iniziale inline non cambia remove né diventa obsoleto.
            const { result, rerender } = renderHook(({ initial }) => useStorage(initial, "list"), {
                initialProps: { initial: ["a"] },
            });
            const firstRemove = result.current[2];

            rerender({ initial: ["b"] });
            act(() => result.current[2]());

            expect(result.current[2]).toBe(firstRemove);
            expect(result.current[0]).toEqual(["b"]);
        });

        it("clears the whole localStorage when called with true", () => {
            localStorage.setItem("other", "1");
            const { result } = renderHook(() => useStorage("light", "theme"));
            act(() => result.current[1]("dark"));

            act(() => result.current[2](true));

            expect(result.current[0]).toBe("light");
            expect(localStorage.length).toBe(0);
        });

        it("resets to the initial value without throwing when localStorage cannot be written (#113)", () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            const { result } = renderHook(() => useStorage("light", "theme"));
            act(() => result.current[1]("dark"));
            vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
                throw new DOMException("Storage blocked", "SecurityError");
            });

            expect(() => act(() => result.current[2]())).not.toThrow();
            expect(result.current[0]).toBe("light");
            expect(console.error).toHaveBeenCalledWith(
                "Errore nella rimozione dal localStorage:",
                expect.objectContaining({ name: "SecurityError" }),
            );
        });

        it("resets to the initial value without throwing when localStorage cannot be cleared (#113)", () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            const { result } = renderHook(() => useStorage("light", "theme"));
            act(() => result.current[1]("dark"));
            vi.spyOn(Storage.prototype, "clear").mockImplementation(() => {
                throw new DOMException("Storage blocked", "SecurityError");
            });

            expect(() => act(() => result.current[2](true))).not.toThrow();
            expect(result.current[0]).toBe("light");
            expect(console.error).toHaveBeenCalledWith(
                "Errore nella rimozione dal localStorage:",
                expect.objectContaining({ name: "SecurityError" }),
            );
        });
    });
});
