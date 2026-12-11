import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useUserActivityLogger } from "./useUserActivityLogger";

// Non esportato dal package e non usato da nessuna parte in src/: un aiuto per il debug che riporta
// l'attività dell'utente in console.

const setVisibilityState = (state) => {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
};

describe("useUserActivityLogger", () => {
    let log;

    beforeEach(() => {
        log = vi.spyOn(console, "log").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        delete document.visibilityState;
    });

    it("logs nothing until the user's activity changes", () => {
        renderHook(() => useUserActivityLogger());

        expect(log).not.toHaveBeenCalled();
    });

    it("logs the page visibility when the user switches tab", () => {
        renderHook(() => useUserActivityLogger());

        setVisibilityState("hidden");
        document.dispatchEvent(new Event("visibilitychange"));

        expect(log).toHaveBeenCalledWith("[visibilitychange]", "hidden");
    });

    it("logs the window gaining and losing the focus", () => {
        renderHook(() => useUserActivityLogger());

        window.dispatchEvent(new Event("blur"));
        window.dispatchEvent(new Event("focus"));

        expect(log.mock.calls).toEqual([
            [expect.stringMatching(/^\[blur\]/)],
            [expect.stringMatching(/^\[focus\]/)],
        ]);
    });

    it("logs the page being hidden and shown, with whether the back/forward cache kept it", () => {
        renderHook(() => useUserActivityLogger());

        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));

        expect(log.mock.calls).toEqual([
            [expect.stringMatching(/^\[pagehide\]/), true],
            [expect.stringMatching(/^\[pageshow\]/), true],
        ]);
    });

    it("logs nothing once unmounted", () => {
        const { unmount } = renderHook(() => useUserActivityLogger());
        const dispatchAll = () => {
            document.dispatchEvent(new Event("visibilitychange"));
            ["focus", "blur", "pageshow", "pagehide"].forEach((type) => window.dispatchEvent(new Event(type)));
        };
        dispatchAll();
        expect(log).toHaveBeenCalledTimes(5);

        unmount();
        dispatchAll();

        expect(log).toHaveBeenCalledTimes(5);
    });
});
