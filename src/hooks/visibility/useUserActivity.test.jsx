import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useUserActivity } from "./useUserActivity";
import { trackListeners } from "../../test/listeners.js";

// Hook interno (non esportato): ConfigProvider espone il suo valore come `activity` della config.

const setVisibilityState = (state) => {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
};

const dispatch = (target, event) => {
    act(() => {
        target.dispatchEvent(event);
    });
};

const switchTab = (state) => {
    setVisibilityState(state);
    dispatch(document, new Event("visibilitychange"));
};

describe("useUserActivity", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        delete document.visibilityState;
    });

    it("reports an active user on a visible page that has the focus", () => {
        setVisibilityState("visible");
        vi.spyOn(document, "hasFocus").mockReturnValue(true);

        const { result } = renderHook(() => useUserActivity());

        expect(result.current).toEqual({
            visibilityState: "visible",
            isVisible: true,
            isHidden: false,
            hasFocus: true,
            isActive: true,
            isFromBFCache: false,
            isPageHidden: false,
        });
    });

    it("reports an inactive user on a visible page without the focus", () => {
        setVisibilityState("visible");
        vi.spyOn(document, "hasFocus").mockReturnValue(false);

        const { result } = renderHook(() => useUserActivity());

        expect(result.current.isVisible).toBe(true);
        expect(result.current.hasFocus).toBe(false);
        expect(result.current.isActive).toBe(false);
    });

    it("follows the user switching to another tab and back", () => {
        setVisibilityState("visible");
        vi.spyOn(document, "hasFocus").mockReturnValue(true);
        const { result } = renderHook(() => useUserActivity());

        switchTab("hidden");

        expect(result.current.visibilityState).toBe("hidden");
        expect(result.current.isHidden).toBe(true);
        expect(result.current.isVisible).toBe(false);
        expect(result.current.isActive).toBe(false);

        switchTab("visible");

        expect(result.current.isVisible).toBe(true);
        expect(result.current.isActive).toBe(true);
    });

    it("follows the window losing and regaining the focus", () => {
        setVisibilityState("visible");
        vi.spyOn(document, "hasFocus").mockReturnValue(true);
        const { result } = renderHook(() => useUserActivity());

        dispatch(window, new Event("blur"));

        expect(result.current.hasFocus).toBe(false);
        expect(result.current.isActive).toBe(false);

        dispatch(window, new Event("focus"));

        expect(result.current.hasFocus).toBe(true);
        expect(result.current.isActive).toBe(true);
    });

    it("reports a page left by the user and restored from the back/forward cache", () => {
        const { result } = renderHook(() => useUserActivity());

        dispatch(window, new PageTransitionEvent("pagehide", { persisted: true }));

        expect(result.current.isPageHidden).toBe(true);

        dispatch(window, new PageTransitionEvent("pageshow", { persisted: true }));

        expect(result.current.isPageHidden).toBe(false);
        expect(result.current.isFromBFCache).toBe(true);
    });

    it("reports a page shown again without the back/forward cache", () => {
        const { result } = renderHook(() => useUserActivity());
        dispatch(window, new PageTransitionEvent("pageshow", { persisted: true }));

        dispatch(window, new PageTransitionEvent("pagehide"));
        dispatch(window, new PageTransitionEvent("pageshow", { persisted: false }));

        expect(result.current.isPageHidden).toBe(false);
        expect(result.current.isFromBFCache).toBe(false);
    });

    it("stops listening to the page once unmounted", () => {
        const windowListeners = trackListeners(window);
        const documentListeners = trackListeners(document);
        const { unmount } = renderHook(() => useUserActivity());
        const windowEvents = ["focus", "blur", "pageshow", "pagehide"];

        expect(documentListeners.attached("visibilitychange")).toBe(1);
        windowEvents.forEach((type) => expect(windowListeners.attached(type)).toBe(1));

        unmount();

        expect(documentListeners.attached("visibilitychange")).toBe(0);
        windowEvents.forEach((type) => expect(windowListeners.attached(type)).toBe(0));
    });
});
