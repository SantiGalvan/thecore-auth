import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useOrientation } from "./useOrientation";
import { trackListeners } from "../../test/listeners.js";

const originalWidth = Object.getOwnPropertyDescriptor(window, "innerWidth");
const originalHeight = Object.getOwnPropertyDescriptor(window, "innerHeight");

// jsdom non ridimensiona mai la finestra: i test ne impostano le dimensioni e inviano da soli l'evento resize.
const setWindowSize = (width, height) => {
    Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: height, configurable: true });
};

const resizeWindow = (width, height) => {
    setWindowSize(width, height);
    act(() => {
        window.dispatchEvent(new Event("resize"));
    });
};

describe("useOrientation", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        Object.defineProperty(window, "innerWidth", originalWidth);
        Object.defineProperty(window, "innerHeight", originalHeight);
    });

    it("reports landscape when the window is wider than tall", () => {
        setWindowSize(1280, 720);

        const { result } = renderHook(() => useOrientation());

        expect(result.current).toBe("landscape");
    });

    it("reports portrait when the window is taller than wide", () => {
        setWindowSize(390, 844);

        const { result } = renderHook(() => useOrientation());

        expect(result.current).toBe("portrait");
    });

    it("reports portrait for a square window", () => {
        setWindowSize(800, 800);

        const { result } = renderHook(() => useOrientation());

        expect(result.current).toBe("portrait");
    });

    it("follows the window as the user rotates the device", () => {
        setWindowSize(390, 844);
        const { result } = renderHook(() => useOrientation());

        resizeWindow(844, 390);
        expect(result.current).toBe("landscape");

        resizeWindow(390, 844);
        expect(result.current).toBe("portrait");
    });

    it("stops listening to resizes once unmounted", () => {
        const windowListeners = trackListeners(window);
        setWindowSize(390, 844);
        const { unmount } = renderHook(() => useOrientation());

        expect(windowListeners.attached("resize")).toBe(1);

        unmount();

        expect(windowListeners.attached("resize")).toBe(0);
    });
});
