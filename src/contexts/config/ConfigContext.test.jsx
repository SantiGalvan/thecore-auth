import "fake-indexeddb/auto";
import { StrictMode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { ConfigProvider, useConfig } from "./ConfigContext.jsx";
import { CONFIG_NOT_FOUND, stubFetch } from "../../test/network.js";
import { version as packageVersion } from "../../../package.json";

// Renders useConfig inside a real ConfigProvider and waits until config.json is loaded.
const renderLoadedConfig = async () => {
    const { result } = renderHook(() => useConfig(), { wrapper: ConfigProvider });
    await waitFor(() => expect(result.current).not.toBeNull());
    return result;
};

describe("ConfigProvider loading config.json", () => {
    beforeEach(() => {
        sessionStorage.clear();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("exposes every configured value to the host app", async () => {
        stubFetch({ config: { baseUri: "https://api.example.test", firstPrivatePath: "/dashboard/", alertTimeout: 3000 } });

        const result = await renderLoadedConfig();

        expect(result.current).toMatchObject({
            baseUri: "https://api.example.test",
            firstPrivatePath: "/dashboard/",
            alertTimeout: 3000,
        });
    });

    it("renders the host app only once config.json is loaded", async () => {
        stubFetch({ config: { baseUri: "https://api.example.test" } });

        render(<ConfigProvider><p>Host app</p></ConfigProvider>);

        expect(screen.queryByText("Host app")).not.toBeInTheDocument();
        expect(await screen.findByText("Host app")).toBeVisible();
    });

    it("reads the version from the host app's package.json", async () => {
        const fetchMock = stubFetch({ config: { baseUri: "" }, packageJson: { version: "4.2.0" } });

        const result = await renderLoadedConfig();

        expect(result.current.version).toBe("4.2.0");
        expect(fetchMock).toHaveBeenCalledWith("/package.json");
    });

    it("uses the package's own version in development without fetching package.json", async () => {
        const fetchMock = stubFetch({ config: { isDevelopment: true }, packageJson: { version: "4.2.0" } });

        const result = await renderLoadedConfig();

        expect(result.current.version).toBe(packageVersion);
        expect(fetchMock).not.toHaveBeenCalledWith("/package.json");
    });

    it("fetches config.json once when React mounts the provider twice in StrictMode", async () => {
        const fetchMock = stubFetch({ config: { isDevelopment: true } });

        render(<StrictMode><ConfigProvider><p>Host app</p></ConfigProvider></StrictMode>);

        expect(await screen.findByText("Host app")).toBeVisible();
        expect(fetchMock.mock.calls.filter(([url]) => url === "/config.json")).toHaveLength(1);
    });

    it("exposes no session key when hasSessionKey is not set", async () => {
        stubFetch({ config: { isDevelopment: true } });

        const result = await renderLoadedConfig();

        expect(result.current).not.toHaveProperty("sessionKey");
        expect(sessionStorage.getItem("sessionKey")).toBeNull();
    });

    it("creates a session key prefixed by the app key and stores it for the tab", async () => {
        stubFetch({ config: { isDevelopment: true, hasSessionKey: true, appKey: "crm" } });

        const result = await renderLoadedConfig();

        expect(result.current.sessionKey).toMatch(/^crm-[0-9a-f-]{36}$/);
        expect(sessionStorage.getItem("sessionKey")).toBe(result.current.sessionKey);
    });

    it("creates a session key without prefix when no app key is configured", async () => {
        stubFetch({ config: { isDevelopment: true, hasSessionKey: true } });

        const result = await renderLoadedConfig();

        expect(result.current.sessionKey).toMatch(/^[0-9a-f-]{36}$/);
    });

    it("reuses the session key already stored for the tab", async () => {
        sessionStorage.setItem("sessionKey", "crm-existing-key");
        stubFetch({ config: { isDevelopment: true, hasSessionKey: true, appKey: "crm" } });

        const result = await renderLoadedConfig();

        expect(result.current.sessionKey).toBe("crm-existing-key");
    });

    it("exposes the user's activity on the page", async () => {
        stubFetch({ config: { isDevelopment: true } });

        const result = await renderLoadedConfig();

        expect(result.current.activity).toMatchObject({ visibilityState: "visible" });
    });

    it.fails("keeps the user's activity current when the page is hidden (#90)", async () => {
        stubFetch({ config: { isDevelopment: true } });
        const result = await renderLoadedConfig();

        act(() => { window.dispatchEvent(new Event("pagehide")); });

        expect(result.current.activity.isPageHidden).toBe(true);
    });
});

describe("ConfigProvider failing to load its configuration", () => {
    beforeEach(() => {
        sessionStorage.clear();
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("shows the configuration error page instead of the host app when config.json is missing", async () => {
        stubFetch({ config: CONFIG_NOT_FOUND });

        render(<ConfigProvider><p>Host app</p></ConfigProvider>);

        expect(await screen.findByRole("heading", { name: "Errore" })).toBeVisible();
        expect(screen.getByText(/Creare un file config\.json in public/)).toBeVisible();
        expect(screen.queryByText("Host app")).not.toBeInTheDocument();
    });

    it("shows the configuration error page when package.json cannot be fetched", async () => {
        const fetchMock = stubFetch({ config: { baseUri: "" } });
        fetchMock.mockImplementation(async (url) => {
            if (url === "/config.json") return { ok: true, status: 200, json: async () => ({ baseUri: "" }) };
            throw new TypeError("Failed to fetch");
        });

        render(<ConfigProvider><p>Host app</p></ConfigProvider>);

        expect(await screen.findByRole("heading", { name: "Errore" })).toBeVisible();
        expect(screen.queryByText("Host app")).not.toBeInTheDocument();
    });
});

describe("useConfig", () => {
    it("throws when used outside a ConfigProvider", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(() => renderHook(() => useConfig())).toThrow("Non puoi leggere i config");

        vi.restoreAllMocks();
    });
});

describe("ConfigProvider IndexedDB helpers", () => {
    // Branches no test can reach (dead `if (!db)` guards, get/put onerror): #92.
    // Every test opens its own database: the helpers never close their connections,
    // so a shared database could not be deleted between tests.
    let dbName;
    let config;

    beforeEach(async () => {
        sessionStorage.clear();
        dbName = `test-db-${crypto.randomUUID()}`;
        stubFetch({ config: { isDevelopment: true } });
        config = (await renderLoadedConfig()).current;
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("opens a database with the requested store", async () => {
        const db = await config.openIndexedDB(dbName, "orders");

        expect(db.name).toBe(dbName);
        expect([...db.objectStoreNames]).toEqual(["orders"]);
    });

    it("rejects opening a database that already exists at a newer version", async () => {
        await new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 2);
            request.onsuccess = (e) => { e.target.result.close(); resolve(); };
            request.onerror = (e) => reject(e.target.error);
        });

        await expect(config.openIndexedDB(dbName, "orders")).rejects.toMatchObject({ name: "VersionError" });
    });

    it("reads back a record it wrote, by id", async () => {
        await config.setDataIndexedDB(dbName, "orders", { id: 7, total: 120 });

        await expect(config.getDataIndexedDB(dbName, "orders", 7)).resolves.toEqual({ id: 7, total: 120 });
    });

    it("resolves the key of the record it wrote", async () => {
        await expect(config.setDataIndexedDB(dbName, "orders", { id: 7 })).resolves.toBe(7);
    });

    it("overwrites the record with the same id", async () => {
        await config.setDataIndexedDB(dbName, "orders", { id: 7, total: 120 });
        await config.setDataIndexedDB(dbName, "orders", { id: 7, total: 90 });

        await expect(config.getDataIndexedDB(dbName, "orders", 7)).resolves.toEqual({ id: 7, total: 90 });
    });

    it("resolves undefined for a missing record", async () => {
        await expect(config.getDataIndexedDB(dbName, "orders", 404)).resolves.toBeUndefined();
    });

    it("rejects a record without an id", async () => {
        await expect(config.setDataIndexedDB(dbName, "orders", { total: 120 }))
            .rejects.toMatchObject({ name: "DataError" });
    });

    it("generates the current timestamp as id when it is free", async () => {
        vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ["Date"] });

        await expect(config.generateUniqueId(dbName, "orders")).resolves.toBe(1_700_000_000_000);
    });

    it("generates the next free id after the timestamps already taken", async () => {
        vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ["Date"] });
        await config.setDataIndexedDB(dbName, "orders", { id: 1_700_000_000_000 });
        await config.setDataIndexedDB(dbName, "orders", { id: 1_700_000_000_001 });

        await expect(config.generateUniqueId(dbName, "orders")).resolves.toBe(1_700_000_000_002);
    });

    it("stores a record without id under a generated id", async () => {
        vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ["Date"] });
        const order = { total: 120 };

        await config.setDataWithAutoId(dbName, "orders", order);

        expect(order.id).toBe(1_700_000_000_000);
        await expect(config.getDataIndexedDB(dbName, "orders", 1_700_000_000_000))
            .resolves.toEqual({ id: 1_700_000_000_000, total: 120 });
    });

    it("keeps the id of a record that already has one", async () => {
        await config.setDataWithAutoId(dbName, "orders", { id: 7, total: 120 });

        await expect(config.getDataIndexedDB(dbName, "orders", 7)).resolves.toEqual({ id: 7, total: 120 });
    });

    it.fails("writes to a second store of the same database (#91)", async () => {
        await config.setDataIndexedDB(dbName, "orders", { id: 1 });

        await config.setDataIndexedDB(dbName, "customers", { id: 2, name: "Ada" });

        await expect(config.getDataIndexedDB(dbName, "customers", 2)).resolves.toEqual({ id: 2, name: "Ada" });
    });
});

describe("ConfigProvider date helper", () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it("formats the current date as dd/mm/yyyy hh:mm:ss", async () => {
        sessionStorage.clear();
        stubFetch({ config: { isDevelopment: true } });
        const config = (await renderLoadedConfig()).current;
        vi.useFakeTimers({ now: new Date(2026, 0, 5, 9, 3, 7), toFake: ["Date"] });

        expect(config.setCurrentDate()).toBe("05/01/2026 09:03:07");
    });
});
