import { describe, it, expect } from "vitest";
import { RESERVED_KEYS, overlayDeviceConfig } from "./effectiveConfig.js";

describe("overlayDeviceConfig", () => {
    it("returns null when neither the bundled config nor a device config exists", () => {
        expect(overlayDeviceConfig(null, null)).toBeNull();
        expect(overlayDeviceConfig(undefined, undefined)).toBeNull();
    });

    it("returns the bundled config alone when no device config exists", () => {
        expect(overlayDeviceConfig({ baseUri: "https://bundled.example.test", autoLogin: false }, null))
            .toEqual({ baseUri: "https://bundled.example.test", autoLogin: false });
    });

    it("returns the device config alone when no bundled config exists", () => {
        expect(overlayDeviceConfig(null, { baseUri: "https://device.example.test" }))
            .toEqual({ baseUri: "https://device.example.test" });
    });

    it("treats an empty device config as a device config", () => {
        expect(overlayDeviceConfig(null, {})).toEqual({});
    });

    it("lets a key of the device config replace the same key of the bundled config and keeps the others", () => {
        const bundled = { baseUri: "https://bundled.example.test", alertTimeout: 3000 };

        expect(overlayDeviceConfig(bundled, { baseUri: "https://device.example.test", appKey: "device" }))
            .toEqual({ baseUri: "https://device.example.test", alertTimeout: 3000, appKey: "device" });
    });

    it("replaces a nested object whole, not key by key", () => {
        const bundled = { axiosErrors: { unauthorized: "bundled 401", notFound: "bundled 404" } };

        expect(overlayDeviceConfig(bundled, { axiosErrors: { unauthorized: "device 401" } }))
            .toEqual({ axiosErrors: { unauthorized: "device 401" } });
    });

    it("drops every reserved key from the device config", () => {
        const forged = Object.fromEntries(RESERVED_KEYS.map(key => [key, "forged"]));

        expect(overlayDeviceConfig({ baseUri: "https://bundled.example.test" }, forged))
            .toEqual({ baseUri: "https://bundled.example.test" });
    });

    it("drops every reserved key from the bundled config too", () => {
        const forged = Object.fromEntries(RESERVED_KEYS.map(key => [key, "forged"]));

        expect(overlayDeviceConfig({ ...forged, baseUri: "https://bundled.example.test" }, null))
            .toEqual({ baseUri: "https://bundled.example.test" });
    });

    it("leaves the keys that drive computed values to the configs", () => {
        expect(overlayDeviceConfig({ isDevelopment: true }, { hasSessionKey: true, appKey: "device" }))
            .toEqual({ isDevelopment: true, hasSessionKey: true, appKey: "device" });
    });

    it("does not change the configs it is given", () => {
        const bundled = { baseUri: "https://bundled.example.test", sessionKey: "bundled" };
        const device = { baseUri: "https://device.example.test", version: "6.6.6" };

        overlayDeviceConfig(bundled, device);

        expect(bundled).toEqual({ baseUri: "https://bundled.example.test", sessionKey: "bundled" });
        expect(device).toEqual({ baseUri: "https://device.example.test", version: "6.6.6" });
    });
});
