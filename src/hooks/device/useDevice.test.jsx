import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";

const USER_AGENTS = {
    iPhone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    iPad: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    // Safari su macOS, e su un iPad che chiede il sito desktop (iPadOS 13+).
    macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
    androidPhone: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
    androidTablet: "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    smartTv: "Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/4.0 Chrome/76.0.3809.146 TV Safari/537.36",
    playStation: "Mozilla/5.0 (PlayStation; PlayStation 5/2.26) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0 Safari/605.1.15",
    androidFirefox: "Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0",
    chromebook:"Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
};

// jsdom espone i touch event sul document; un browser desktop no.
const touchOwner = (() => {
    let proto = document;
    while (proto && !Object.prototype.hasOwnProperty.call(proto, "ontouchend")) proto = Object.getPrototypeOf(proto);
    return proto;
})();
const touchDescriptor = Object.getOwnPropertyDescriptor(touchOwner, "ontouchend");

const stubBrowser = ({ userAgent, platform = "", touch = false }) => {
    Object.defineProperty(navigator, "userAgent", { value: userAgent, configurable: true });
    Object.defineProperty(navigator, "platform", { value: platform, configurable: true });
    if (!touch) delete touchOwner.ontouchend;
};

// Il dispositivo viene analizzato una volta per istanza del modulo: ogni test ne carica una nuova.
const renderUseDevice = async () => {
    const { useDevice } = await import("./useDevice");
    return renderHook(() => useDevice());
};

describe("useDevice", () => {
    beforeEach(() => {
        vi.resetModules();
    });

    afterEach(() => {
        delete navigator.userAgent;
        delete navigator.platform;
        Object.defineProperty(touchOwner, "ontouchend", touchDescriptor);
    });

    it("describes an iPhone as a mobile device", async () => {
        stubBrowser({ userAgent: USER_AGENTS.iPhone, platform: "iPhone", touch: true });

        const { result } = await renderUseDevice();

        expect(result.current).toEqual({
            type: "mobile",
            os: "iOS",
            browser: "Mobile Safari",
            vendor: "Apple",
            model: "iPhone",
            isMobile: true,
            isTablet: false,
            isDesktop: false,
            isIPhone: true,
            isIPad: false,
            isAndroid: false,
        });
    });

    it("describes an Android phone as a mobile device", async () => {
        stubBrowser({ userAgent: USER_AGENTS.androidPhone, platform: "Linux armv8l", touch: true });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({
            type: "mobile",
            os: "Android",
            vendor: "Google",
            model: "Pixel 8",
            isMobile: true,
            isDesktop: false,
            isIPhone: false,
            isAndroid: true,
        });
    });

    it("describes an iPad as a tablet", async () => {
        stubBrowser({ userAgent: USER_AGENTS.iPad, platform: "iPad", touch: true });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({
            type: "tablet",
            os: "iOS",
            model: "iPad",
            isMobile: false,
            isTablet: true,
            isDesktop: false,
            isIPad: true,
        });
    });

    it("describes an Android tablet as a tablet", async () => {
        stubBrowser({ userAgent: USER_AGENTS.androidTablet, platform: "Linux armv8l", touch: true });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({
            type: "tablet",
            vendor: "Samsung",
            isTablet: true,
            isIPad: false,
            isAndroid: true,
        });
    });

    it("describes an iPad that Safari masks as a Mac as a tablet", async () => {
        stubBrowser({ userAgent: USER_AGENTS.macSafari, platform: "MacIntel", touch: true });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({
            type: "tablet",
            isMobile: false,
            isTablet: true,
            isDesktop: false,
            isIPad: true,
        });
    });

    it("reports the iPad model and iOS for an iPad that Safari masks as a Mac (#144)", async () => {
        stubBrowser({ userAgent: USER_AGENTS.macSafari, platform: "MacIntel", touch: true });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({ model: "iPad", os: "iOS" });
    });

    it("names the model iPad and iOS for a touch Mac platform whose user agent names no device", async () => {
        // La web view di un'app su iPad può inviare un proprio user agent, che il parser non sa leggere.
        stubBrowser({ userAgent: "KioskApp/1.0", platform: "MacIntel", touch: true });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({
            type: "tablet",
            os: "iOS",
            model: "iPad",
            isTablet: true,
            isDesktop: false,
            isIPad: true,
        });
    });

    it("describes a Mac without touch as a desktop", async () => {
        stubBrowser({ userAgent: USER_AGENTS.macSafari, platform: "MacIntel" });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({
            type: "desktop",
            os: "macOS",
            browser: "Safari",
            model: "Macintosh",
            isMobile: false,
            isTablet: false,
            isDesktop: true,
            isIPad: false,
        });
    });

    it("describes a Windows PC as a desktop with no vendor or model", async () => {
        stubBrowser({ userAgent: USER_AGENTS.windows, platform: "Win32" });

        const { result } = await renderUseDevice();

        expect(result.current).toEqual({
            type: "desktop",
            os: "Windows",
            browser: "Chrome",
            vendor: null,
            model: null,
            isMobile: false,
            isTablet: false,
            isDesktop: true,
            isIPhone: false,
            isIPad: false,
            isAndroid: false,
        });
    });

    it("names the browser of Chrome on an Android phone Mobile Chrome (#276)", async () => {
        stubBrowser({ userAgent: USER_AGENTS.androidPhone, platform: "Linux armv8l", touch: true });

        const { result } = await renderUseDevice();

        expect(result.current.browser).toBe("Mobile Chrome");
    });

    it("names the browser of Firefox on an Android phone Mobile Firefox (#276)", async () => {
        stubBrowser({ userAgent: USER_AGENTS.androidFirefox, platform: "Linux armv8l", touch: true });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({ browser: "Mobile Firefox", isMobile: true });
    });

    it("names the operating system of a Chromebook Chrome OS (#276)", async () => {
        stubBrowser({ userAgent: USER_AGENTS.chromebook, platform: "Linux x86_64" });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({ os: "Chrome OS", browser: "Chrome", isDesktop: true });
    });

    it("reports a smart TV by its own type, and as a desktop because it is neither mobile nor tablet", async () => {
        // Intenzionale (#145): `type` mantiene il vero tipo di dispositivo, `isDesktop` significa né mobile né tablet.
        stubBrowser({ userAgent: USER_AGENTS.smartTv, platform: "Linux armv7l" });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({
            type: "smarttv",
            isMobile: false,
            isTablet: false,
            isDesktop: true,
        });
    });

    it("reports a game console by its own type, and as a desktop because it is neither mobile nor tablet", async () => {
        // Intenzionale (#145): qualsiasi dispositivo né mobile né tablet conta come desktop, non solo le smart TV.
        stubBrowser({ userAgent: USER_AGENTS.playStation, platform: "PlayStation 5" });

        const { result } = await renderUseDevice();

        expect(result.current).toMatchObject({
            type: "console",
            vendor: "Sony",
            model: "PlayStation 5",
            isMobile: false,
            isTablet: false,
            isDesktop: true,
        });
    });

    it("returns the same device object to every component, without parsing again", async () => {
        stubBrowser({ userAgent: USER_AGENTS.iPhone, platform: "iPhone", touch: true });
        const { useDevice } = await import("./useDevice");

        const first = renderHook(() => useDevice());
        Object.defineProperty(navigator, "userAgent", { value: USER_AGENTS.windows, configurable: true });
        const second = renderHook(() => useDevice());

        expect(second.result.current).toBe(first.result.current);
        expect(second.result.current.type).toBe("mobile");
    });
});
