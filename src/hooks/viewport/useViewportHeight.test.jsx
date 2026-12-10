import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useViewportHeight } from "./useViewportHeight";

const originalInnerHeight = Object.getOwnPropertyDescriptor(window, "innerHeight");

const setInnerHeight = (height) => {
    Object.defineProperty(window, "innerHeight", { value: height, configurable: true });
};

// jsdom has no visualViewport: a browser's is an EventTarget with its own height.
const stubVisualViewport = (height) => {
    const visualViewport = Object.assign(new EventTarget(), { height });
    vi.stubGlobal("visualViewport", visualViewport);
    return visualViewport;
};

const dispatchOnWindow = (type) => {
    act(() => {
        window.dispatchEvent(new Event(type));
    });
};

const vhProperty = () => document.documentElement.style.getPropertyValue("--vh");

describe("useViewportHeight", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        Object.defineProperty(window, "innerHeight", originalInnerHeight);
        document.documentElement.style.removeProperty("--vh");
    });

    it("sets --vh to 1% of the window height and returns null by default", () => {
        setInnerHeight(800);

        const { result } = renderHook(() => useViewportHeight());

        expect(vhProperty()).toBe("8px");
        expect(result.current).toBeNull();
    });

    it("measures the visual viewport when the browser has one", () => {
        setInnerHeight(800);
        stubVisualViewport(500);

        renderHook(() => useViewportHeight());

        expect(vhProperty()).toBe("5px");
    });

    it("returns the height and vh in pixels when asked for values", () => {
        setInnerHeight(700);

        const { result } = renderHook(() => useViewportHeight({ getValues: true }));

        expect(result.current).toEqual({ height: 700, vh: 7 });
        expect(vhProperty()).toBe("7px");
    });

    it("updates --vh and the returned values on resize and on orientation change", () => {
        setInnerHeight(800);
        const { result } = renderHook(() => useViewportHeight({ getValues: true }));

        setInnerHeight(600);
        dispatchOnWindow("resize");

        expect(vhProperty()).toBe("6px");
        expect(result.current).toEqual({ height: 600, vh: 6 });

        setInnerHeight(400);
        dispatchOnWindow("orientationchange");

        expect(vhProperty()).toBe("4px");
        expect(result.current).toEqual({ height: 400, vh: 4 });
    });

    it("keeps --vh on resizes even when no values are asked for", () => {
        setInnerHeight(800);
        const { result } = renderHook(() => useViewportHeight());

        setInnerHeight(300);
        dispatchOnWindow("resize");

        expect(vhProperty()).toBe("3px");
        expect(result.current).toBeNull();
    });

    it("ignores a resize of the visual viewport alone", () => {
        // Intended (#146): --vh does not follow the on-screen keyboard.
        const visualViewport = stubVisualViewport(800);
        renderHook(() => useViewportHeight());

        // On iOS, opening the on-screen keyboard shrinks only the visual viewport.
        visualViewport.height = 450;
        act(() => {
            visualViewport.dispatchEvent(new Event("resize"));
        });

        expect(vhProperty()).toBe("8px");
    });

    it("starts returning values when the host app asks for them after mounting", () => {
        setInnerHeight(800);
        const { result, rerender } = renderHook(({ getValues }) => useViewportHeight({ getValues }), {
            initialProps: { getValues: false },
        });

        expect(result.current).toBeNull();

        rerender({ getValues: true });

        expect(result.current).toEqual({ height: 800, vh: 8 });
    });

    // The last --vh stays on <html> after unmount: the docs promise only that listeners go away.
    it("stops updating --vh once unmounted", () => {
        setInnerHeight(800);
        const { unmount } = renderHook(() => useViewportHeight());

        unmount();
        setInnerHeight(200);
        dispatchOnWindow("resize");
        dispatchOnWindow("orientationchange");

        expect(vhProperty()).toBe("8px");
    });
});
