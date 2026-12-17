import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useEnvironmentInfo } from "./useEnvironmentInfo";
import { useConfig } from "../../contexts/config/ConfigContext.jsx";
import { trackListeners } from "../../test/listeners.js";

vi.mock("../../contexts/config/ConfigContext.jsx", () => ({
    useConfig: vi.fn(),
}));

const defineNavigatorProp = (name, value) => {
    Object.defineProperty(navigator, name, { value, configurable: true });
};

describe("useEnvironmentInfo - static fields", () => {
    beforeEach(() => {
        useConfig.mockReturnValue({ environmentInfoLog: true });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("exposes hardwareConcurrency read from navigator", () => {
        defineNavigatorProp("hardwareConcurrency", 8);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.hardwareConcurrency).toBe(8);
    });

    it("exposes deviceMemory as undefined when the browser does not support it", () => {
        defineNavigatorProp("deviceMemory", undefined);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.deviceMemory).toBeUndefined();
    });

    it("exposes maxTouchPoints and cookieEnabled read from navigator", () => {
        defineNavigatorProp("maxTouchPoints", 5);
        defineNavigatorProp("cookieEnabled", true);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.maxTouchPoints).toBe(5);
        expect(result.current.cookieEnabled).toBe(true);
    });

    it("exposes screen dimensions read from the screen object", () => {
        vi.spyOn(window.screen, "width", "get").mockReturnValue(1920);
        vi.spyOn(window.screen, "height", "get").mockReturnValue(1080);
        vi.spyOn(window.screen, "availWidth", "get").mockReturnValue(1900);
        vi.spyOn(window.screen, "availHeight", "get").mockReturnValue(1040);
        vi.spyOn(window.screen, "colorDepth", "get").mockReturnValue(24);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.screen).toEqual({
            width: 1920,
            height: 1080,
            availWidth: 1900,
            availHeight: 1040,
            colorDepth: 24,
        });
    });

    it("exposes userAgentData low-entropy fields when supported, undefined otherwise", () => {
        defineNavigatorProp("userAgentData", {
            platform: "Linux",
            mobile: false,
            brands: [{ brand: "Chromium", version: "126" }],
        });

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.userAgentData).toEqual({
            platform: "Linux",
            mobile: false,
            brands: [{ brand: "Chromium", version: "126" }],
        });

        defineNavigatorProp("userAgentData", undefined);

        const { result: resultWithoutUAData } = renderHook(() => useEnvironmentInfo());

        expect(resultWithoutUAData.current.userAgentData).toBeUndefined();
    });

    it("exposes capability flags as booleans based on feature presence on navigator", () => {
        defineNavigatorProp("bluetooth", {});
        defineNavigatorProp("usb", undefined);
        defineNavigatorProp("share", vi.fn());

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.capabilities.bluetooth).toBe(true);
        expect(result.current.capabilities.usb).toBe(false);
        expect(result.current.capabilities.share).toBe(true);
    });
});

describe("useEnvironmentInfo - dynamic fields", () => {
    beforeEach(() => {
        useConfig.mockReturnValue({ environmentInfoLog: true });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        defineNavigatorProp("storage", undefined);
    });

    it("updates language, languages and timeZone together on languagechange", () => {
        defineNavigatorProp("language", "it-IT");
        defineNavigatorProp("languages", ["it-IT", "en-US"]);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.language).toBe("it-IT");
        expect(result.current.languages).toEqual(["it-IT", "en-US"]);
        expect(typeof result.current.timeZone).toBe("string");

        defineNavigatorProp("language", "en-US");
        defineNavigatorProp("languages", ["en-US"]);

        act(() => {
            window.dispatchEvent(new Event("languagechange"));
        });

        expect(result.current.language).toBe("en-US");
        expect(result.current.languages).toEqual(["en-US"]);
    });

    it("updates devicePixelRatio on resize", () => {
        vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(1);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.devicePixelRatio).toBe(1);

        vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(2);

        act(() => {
            window.dispatchEvent(new Event("resize"));
        });

        expect(result.current.devicePixelRatio).toBe(2);
    });

    it("updates orientation on screen.orientation change", () => {
        const listeners = {};
        const orientation = {
            type: "portrait-primary",
            angle: 0,
            addEventListener: (event, cb) => { listeners[event] = cb; },
            removeEventListener: vi.fn(),
        };
        Object.defineProperty(window.screen, "orientation", { value: orientation, configurable: true });

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.orientation).toEqual({ type: "portrait-primary", angle: 0 });

        orientation.type = "landscape-primary";
        orientation.angle = 90;

        act(() => {
            listeners.change();
        });

        expect(result.current.orientation).toEqual({ type: "landscape-primary", angle: 90 });
    });

    it("updates isOnline on online/offline events", () => {
        defineNavigatorProp("onLine", true);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.isOnline).toBe(true);

        defineNavigatorProp("onLine", false);

        act(() => {
            window.dispatchEvent(new Event("offline"));
        });

        expect(result.current.isOnline).toBe(false);
    });

    it("updates independently-wired media query preferences on their own change event", () => {
        const mediaQueryLists = {};
        vi.stubGlobal("matchMedia", vi.fn((query) => {
            if (!mediaQueryLists[query]) {
                const listeners = [];
                mediaQueryLists[query] = {
                    matches: false,
                    media: query,
                    addEventListener: (event, cb) => listeners.push(cb),
                    removeEventListener: vi.fn(),
                    _fireChange: (matches) => {
                        mediaQueryLists[query].matches = matches;
                        listeners.forEach((cb) => cb({ matches }));
                    },
                };
            }
            return mediaQueryLists[query];
        }));

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.prefersColorSchemeDark).toBe(false);
        expect(result.current.prefersReducedMotion).toBe(false);

        act(() => {
            mediaQueryLists["(prefers-color-scheme: dark)"]._fireChange(true);
        });

        expect(result.current.prefersColorSchemeDark).toBe(true);
        expect(result.current.prefersReducedMotion).toBe(false);
    });

    it("exposes navigator.connection fields when supported and updates on its change event", () => {
        const listeners = {};
        defineNavigatorProp("connection", {
            effectiveType: "4g",
            downlink: 10,
            rtt: 50,
            saveData: false,
            type: "wifi",
            addEventListener: (event, cb) => { listeners[event] = cb; },
            removeEventListener: vi.fn(),
        });

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.connection).toEqual({
            effectiveType: "4g",
            downlink: 10,
            rtt: 50,
            saveData: false,
            type: "wifi",
        });

        navigator.connection.effectiveType = "2g";
        navigator.connection.saveData = true;

        act(() => {
            listeners.change();
        });

        expect(result.current.connection.effectiveType).toBe("2g");
        expect(result.current.connection.saveData).toBe(true);
    });

    it("exposes connection as undefined when navigator.connection is not supported", () => {
        defineNavigatorProp("connection", undefined);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.connection).toBeUndefined();
    });

    it("reads storage estimate once on mount and allows manual refresh", async () => {
        const estimate = vi.fn()
            .mockResolvedValueOnce({ usage: 100, quota: 1000 })
            .mockResolvedValueOnce({ usage: 200, quota: 1000 });
        defineNavigatorProp("storage", { estimate });

        const { result } = renderHook(() => useEnvironmentInfo());

        await act(async () => {
            await Promise.resolve();
        });

        expect(result.current.storageUsage).toBe(100);
        expect(result.current.storageQuota).toBe(1000);

        await act(async () => {
            await result.current.refreshStorageEstimate();
        });

        expect(result.current.storageUsage).toBe(200);
        expect(estimate).toHaveBeenCalledTimes(2);
    });
});

describe("useEnvironmentInfo - config-gated logging", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("logs every field individually with the [useEnvironmentInfo] prefix when environmentInfoLog is true", () => {
        useConfig.mockReturnValue({ environmentInfoLog: true });
        defineNavigatorProp("hardwareConcurrency", 8);
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        renderHook(() => useEnvironmentInfo());

        expect(logSpy).toHaveBeenCalledWith("[useEnvironmentInfo] hardwareConcurrency:", 8);
    });

    it("does not log anything when environmentInfoLog is false", () => {
        useConfig.mockReturnValue({ environmentInfoLog: false });
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        renderHook(() => useEnvironmentInfo());

        expect(logSpy).not.toHaveBeenCalled();
    });

    it("does not log and does not throw when environmentInfoLog is missing from config.json", () => {
        useConfig.mockReturnValue({});
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(logSpy).not.toHaveBeenCalled();
        expect(result.current.isOnline).toBeDefined();
    });
});

// Un event target del browser al posto di screen.orientation, navigator.connection o di una
// MediaQueryList, nessuno dei quali è fornito da jsdom.
const fakeEventTarget = (fields) => Object.assign(new EventTarget(), fields);

const defineScreenOrientation = (value) => {
    Object.defineProperty(window.screen, "orientation", { value, configurable: true });
};

describe("useEnvironmentInfo - unsupported APIs and locale", () => {
    beforeEach(() => {
        useConfig.mockReturnValue({ environmentInfoLog: false });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        defineNavigatorProp("storage", undefined);
        delete navigator.connection;
        delete navigator.language;
        delete navigator.onLine;
        delete window.screen.orientation;
    });

    it("derives the numbering system and calendar from a browser language (#147)", () => {
        defineNavigatorProp("language", "ar-EG");

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.locale).toEqual({ numberingSystem: "arab", calendar: "gregory" });
    });

    it("reads the numbering system and calendar a language tag spells out", () => {
        defineNavigatorProp("language", "th-TH-u-nu-thai-ca-buddhist");

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.locale).toEqual({ numberingSystem: "thai", calendar: "buddhist" });
    });

    it("recomputes the locale when the user changes language", () => {
        defineNavigatorProp("language", "th-TH-u-nu-thai");
        const { result } = renderHook(() => useEnvironmentInfo());

        defineNavigatorProp("language", "ja-JP-u-ca-japanese");
        act(() => {
            window.dispatchEvent(new Event("languagechange"));
        });

        expect(result.current.locale).toEqual({ numberingSystem: "latn", calendar: "japanese" });
    });

    it("leaves the locale fields undefined when the browser reports no language", () => {
        defineNavigatorProp("language", undefined);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.language).toBeUndefined();
        expect(result.current.locale).toEqual({ numberingSystem: undefined, calendar: undefined });
    });

    it("leaves the orientation fields undefined when screen.orientation is not supported", () => {
        defineScreenOrientation(undefined);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.orientation).toEqual({ type: undefined, angle: undefined });
    });

    it("leaves the media query preferences undefined when matchMedia is not supported", () => {
        vi.stubGlobal("matchMedia", undefined);

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current.prefersColorSchemeDark).toBeUndefined();
        expect(result.current.prefersReducedMotion).toBeUndefined();
        expect(result.current.prefersContrastMore).toBeUndefined();
        expect(result.current.forcedColorsActive).toBeUndefined();
        expect(result.current.prefersReducedData).toBeUndefined();
        expect(result.current.isStandalonePwa).toBeUndefined();
    });

    it("reads each media query preference from its own query", () => {
        const matching = ["(prefers-reduced-motion: reduce)", "(display-mode: standalone)"];
        vi.stubGlobal("matchMedia", (query) => fakeEventTarget({ media: query, matches: matching.includes(query) }));

        const { result } = renderHook(() => useEnvironmentInfo());

        expect(result.current).toMatchObject({
            prefersColorSchemeDark: false,
            prefersReducedMotion: true,
            prefersContrastMore: false,
            forcedColorsActive: false,
            prefersReducedData: false,
            isStandalonePwa: true,
        });
    });

    it("leaves the storage estimate undefined, and the refresh harmless, when storage.estimate is not supported", async () => {
        defineNavigatorProp("storage", undefined);
        const { result } = renderHook(() => useEnvironmentInfo());

        await act(async () => {
            await result.current.refreshStorageEstimate();
        });

        expect(result.current.storageUsage).toBeUndefined();
        expect(result.current.storageQuota).toBeUndefined();
    });

    it("reports the user back online after going offline", () => {
        defineNavigatorProp("onLine", false);
        const { result } = renderHook(() => useEnvironmentInfo());

        defineNavigatorProp("onLine", true);
        act(() => {
            window.dispatchEvent(new Event("online"));
        });

        expect(result.current.isOnline).toBe(true);
    });

    it("stops listening to every browser event once unmounted", () => {
        const orientation = fakeEventTarget({ type: "portrait-primary", angle: 0 });
        const connection = fakeEventTarget({ effectiveType: "4g" });
        const mediaQueryLists = [];
        defineScreenOrientation(orientation);
        defineNavigatorProp("connection", connection);
        vi.stubGlobal("matchMedia", (query) => {
            const list = fakeEventTarget({ media: query, matches: false });
            mediaQueryLists.push(trackListeners(list));
            return list;
        });
        const windowListeners = trackListeners(window);
        const orientationListeners = trackListeners(orientation);
        const connectionListeners = trackListeners(connection);
        const windowEvents = ["languagechange", "resize", "online", "offline"];

        const { unmount } = renderHook(() => useEnvironmentInfo());

        windowEvents.forEach((type) => expect(windowListeners.attached(type)).toBe(1));
        expect(orientationListeners.attached("change")).toBe(1);
        expect(connectionListeners.attached("change")).toBe(1);
        expect(mediaQueryLists.reduce((sum, list) => sum + list.attached("change"), 0)).toBe(6);

        unmount();

        windowEvents.forEach((type) => expect(windowListeners.attached(type)).toBe(0));
        expect(orientationListeners.attached("change")).toBe(0);
        expect(connectionListeners.attached("change")).toBe(0);
        expect(mediaQueryLists.reduce((sum, list) => sum + list.attached("change"), 0)).toBe(0);
    });
});

describe("useEnvironmentInfo - logging of changed values", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        delete navigator.storage;
        delete navigator.onLine;
    });

    it("logs the new value of a dynamic field when it changes", () => {
        useConfig.mockReturnValue({ environmentInfoLog: true });
        defineNavigatorProp("onLine", true);
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        renderHook(() => useEnvironmentInfo());

        defineNavigatorProp("onLine", false);
        act(() => {
            window.dispatchEvent(new Event("offline"));
        });

        expect(log).toHaveBeenLastCalledWith("[useEnvironmentInfo] isOnline:", false);
    });

    it("logs a media query preference when it changes", () => {
        useConfig.mockReturnValue({ environmentInfoLog: true });
        const lists = {};
        vi.stubGlobal("matchMedia", (query) => (lists[query] ??= fakeEventTarget({ media: query, matches: false })));
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        renderHook(() => useEnvironmentInfo());

        act(() => {
            lists["(forced-colors: active)"].dispatchEvent(Object.assign(new Event("change"), { matches: true }));
        });

        expect(log).toHaveBeenLastCalledWith("[useEnvironmentInfo] forcedColorsActive:", true);
    });

    it("logs the storage estimate once it is read", async () => {
        useConfig.mockReturnValue({ environmentInfoLog: true });
        defineNavigatorProp("storage", { estimate: vi.fn().mockResolvedValue({ usage: 10, quota: 99 }) });
        const log = vi.spyOn(console, "log").mockImplementation(() => {});

        renderHook(() => useEnvironmentInfo());
        await act(async () => {
            await Promise.resolve();
        });

        expect(log).toHaveBeenCalledWith("[useEnvironmentInfo] storageUsage:", 10);
        expect(log).toHaveBeenCalledWith("[useEnvironmentInfo] storageQuota:", 99);
    });

    it("logs the storage estimate when environmentInfoLog is turned on after mounting (#416)", async () => {
        useConfig.mockReturnValue({ environmentInfoLog: false });
        defineNavigatorProp("storage", { estimate: vi.fn().mockResolvedValue({ usage: 10, quota: 99 }) });
        const log = vi.spyOn(console, "log").mockImplementation(() => {});

        const { rerender } = renderHook(() => useEnvironmentInfo());
        await act(async () => {
            await Promise.resolve();
        });
        // Un device config salvato a runtime accende il log senza reload (ADR 0006).
        useConfig.mockReturnValue({ environmentInfoLog: true });
        rerender();
        await act(async () => {
            await Promise.resolve();
        });

        expect(log).toHaveBeenCalledWith("[useEnvironmentInfo] storageUsage:", 10);
        expect(log).toHaveBeenCalledWith("[useEnvironmentInfo] storageQuota:", 99);
    });

    it("drops a storage estimate that arrives after unmounting (#351)", async () => {
        useConfig.mockReturnValue({ environmentInfoLog: true });
        let resolveEstimate;
        defineNavigatorProp("storage", { estimate: vi.fn(() => new Promise((resolve) => { resolveEstimate = resolve; })) });
        const log = vi.spyOn(console, "log").mockImplementation(() => {});

        const { unmount } = renderHook(() => useEnvironmentInfo());
        unmount();
        await act(async () => {
            resolveEstimate({ usage: 10, quota: 99 });
            await Promise.resolve();
        });

        expect(log).not.toHaveBeenCalledWith("[useEnvironmentInfo] storageUsage:", 10);
    });
});
