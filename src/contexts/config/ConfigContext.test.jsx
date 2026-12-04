import "fake-indexeddb/auto";
import { StrictMode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { ConfigProvider, useConfig } from "./ConfigContext.jsx";
import { CONFIG_NOT_FOUND, PACKAGE_JSON_INVALID, stubFetch } from "../../test/network.js";
import { version as packageVersion } from "../../../package.json";

// A config.json that skips the package.json fetch.
const DEV_CONFIG = { isDevelopment: true };
// Fixed clock for the id and date helpers.
const NOW = 1_700_000_000_000;

// Renders useConfig inside a real ConfigProvider and waits until config.json is loaded.
const renderLoadedConfigHook = async () => {
    const hook = renderHook(() => useConfig(), { wrapper: ConfigProvider });
    await waitFor(() => expect(hook.result.current).not.toBeNull());
    return hook;
};

const renderLoadedConfig = async () => (await renderLoadedConfigHook()).result;

const countConfigFetches = (fetchMock) =>
    fetchMock.mock.calls.filter(([url]) => url === "/config.json").length;

beforeEach(() => {
    sessionStorage.clear();
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("ConfigProvider loading config.json", () => {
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
        const fetchMock = stubFetch({ config: DEV_CONFIG, packageJson: { version: "4.2.0" } });

        const result = await renderLoadedConfig();

        expect(result.current.version).toBe(packageVersion);
        expect(fetchMock).not.toHaveBeenCalledWith("/package.json");
    });

    it("fetches config.json once when React mounts the provider twice in StrictMode", async () => {
        const fetchMock = stubFetch({ config: DEV_CONFIG });

        render(<StrictMode><ConfigProvider><p>Host app</p></ConfigProvider></StrictMode>);

        expect(await screen.findByText("Host app")).toBeVisible();
        expect(countConfigFetches(fetchMock)).toBe(1);
    });

    it("exposes no session key when hasSessionKey is not set", async () => {
        stubFetch({ config: DEV_CONFIG });

        const result = await renderLoadedConfig();

        expect(result.current).not.toHaveProperty("sessionKey");
        expect(sessionStorage.getItem("sessionKey")).toBeNull();
    });

    it("creates a session key prefixed by the app key and stores it for the tab", async () => {
        stubFetch({ config: { ...DEV_CONFIG, hasSessionKey: true, appKey: "crm" } });

        const result = await renderLoadedConfig();

        expect(result.current.sessionKey).toMatch(/^crm-[0-9a-f-]{36}$/);
        expect(sessionStorage.getItem("sessionKey")).toBe(result.current.sessionKey);
    });

    it("creates a session key without prefix when no app key is configured", async () => {
        stubFetch({ config: { ...DEV_CONFIG, hasSessionKey: true } });

        const result = await renderLoadedConfig();

        expect(result.current.sessionKey).toMatch(/^[0-9a-f-]{36}$/);
    });

    it("reuses the session key already stored for the tab", async () => {
        sessionStorage.setItem("sessionKey", "crm-existing-key");
        stubFetch({ config: { ...DEV_CONFIG, hasSessionKey: true, appKey: "crm" } });

        const result = await renderLoadedConfig();

        expect(result.current.sessionKey).toBe("crm-existing-key");
    });

    it("exposes the user's activity on the page", async () => {
        stubFetch({ config: DEV_CONFIG });

        const result = await renderLoadedConfig();

        expect(result.current.activity).toMatchObject({ visibilityState: "visible" });
    });

    it("keeps the user's activity current when the page is hidden (#90)", async () => {
        stubFetch({ config: DEV_CONFIG });
        const result = await renderLoadedConfig();

        act(() => { window.dispatchEvent(new Event("pagehide")); });

        expect(result.current.activity.isPageHidden).toBe(true);
    });

    it("keeps the user's activity current when the window loses focus (#90)", async () => {
        stubFetch({ config: DEV_CONFIG });
        const result = await renderLoadedConfig();

        act(() => { window.dispatchEvent(new Event("focus")); });
        expect(result.current.activity.hasFocus).toBe(true);

        act(() => { window.dispatchEvent(new Event("blur")); });
        expect(result.current.activity).toMatchObject({ hasFocus: false, isActive: false });
    });

    it("keeps the user's activity current when the page comes back from the back/forward cache (#90)", async () => {
        stubFetch({ config: DEV_CONFIG });
        const result = await renderLoadedConfig();

        act(() => { window.dispatchEvent(new Event("pagehide")); });
        act(() => { window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); });

        expect(result.current.activity).toMatchObject({ isFromBFCache: true, isPageHidden: false });
    });

    it("keeps the same config object when the host app re-renders without an activity change", async () => {
        stubFetch({ config: DEV_CONFIG });
        const { result, rerender } = await renderLoadedConfigHook();
        const loaded = result.current;

        rerender();

        expect(result.current).toBe(loaded);
    });
});

describe("ConfigProvider failing to load its configuration", () => {
    beforeEach(() => {
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    it("shows the configuration error page instead of the host app when config.json is missing", async () => {
        stubFetch({ config: CONFIG_NOT_FOUND });

        render(<ConfigProvider><p>Host app</p></ConfigProvider>);

        expect(await screen.findByRole("heading", { name: "Errore" })).toBeVisible();
        expect(screen.getByText(/Creare un file config\.json in public/)).toBeVisible();
        expect(screen.queryByText("Host app")).not.toBeInTheDocument();
    });
});

describe("ConfigProvider when the host app's package.json cannot be read (#93)", () => {
    let warn;

    beforeEach(() => {
        warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    const expectPackageJsonWarning = () =>
        expect(warn).toHaveBeenCalledWith(expect.stringContaining("package.json"), expect.anything());

    it("renders the host app with no version when the package.json fetch fails", async () => {
        stubFetch({ config: { baseUri: "https://api.example.test" }, packageJson: new TypeError("Failed to fetch") });

        const result = await renderLoadedConfig();

        expect(result.current.baseUri).toBe("https://api.example.test");
        expect(result.current.version).toBeUndefined();
        expectPackageJsonWarning();
    });

    it("ignores the version of a package.json that answers 404, even with a JSON body", async () => {
        stubFetch({ config: { baseUri: "" }, packageJson: { version: "9.9.9" }, packageJsonStatus: 404 });

        const result = await renderLoadedConfig();

        expect(result.current.version).toBeUndefined();
        expectPackageJsonWarning();
    });

    it.each([
        ["is not JSON", PACKAGE_JSON_INVALID],
        ["is JSON null", null],
        ["is a JSON string", "1.2.3"],
        ["is a JSON array", ["1.2.3"]],
    ])("renders the host app with no version when the package.json body %s", async (_, packageJson) => {
        stubFetch({ config: { baseUri: "" }, packageJson });

        const result = await renderLoadedConfig();

        expect(result.current.version).toBeUndefined();
        expectPackageJsonWarning();
    });
});

describe("useConfig", () => {
    it("throws when used outside a ConfigProvider", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(() => renderHook(() => useConfig())).toThrow("Non puoi leggere i config");
    });
});

describe("ConfigProvider IndexedDB helpers", () => {
    // The get/put onerror handlers are excluded from coverage: only a real browser can make an issued request fail.
    // Every test opens its own database, so no test sees another test's stores.
    let dbName;
    let helpers;

    beforeEach(async () => {
        dbName = `test-db-${crypto.randomUUID()}`;
        stubFetch({ config: DEV_CONFIG });
        helpers = (await renderLoadedConfig()).current;
    });

    it("opens a database with the requested store", async () => {
        const db = await helpers.openIndexedDB(dbName, "orders");

        expect(db.name).toBe(dbName);
        expect([...db.objectStoreNames]).toEqual(["orders"]);
    });

    it("adds the requested store to a database that already exists at a newer version", async () => {
        await new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 2);
            request.onsuccess = (e) => { e.target.result.close(); resolve(); };
            request.onerror = (e) => reject(e.target.error);
        });

        const db = await helpers.openIndexedDB(dbName, "orders");

        expect([...db.objectStoreNames]).toEqual(["orders"]);
        db.close();
    });

    it("adds the requested store to a database that already has another one (#91)", async () => {
        (await helpers.openIndexedDB(dbName, "orders")).close();

        const db = await helpers.openIndexedDB(dbName, "customers");

        expect([...db.objectStoreNames].sort()).toEqual(["customers", "orders"]);
        db.close();
    });

    it("does not block a later store while a connection it returned is still open (#91)", async () => {
        const first = await helpers.openIndexedDB(dbName, "orders");

        const db = await helpers.openIndexedDB(dbName, "customers");

        expect([...db.objectStoreNames].sort()).toEqual(["customers", "orders"]);
        first.close();
        db.close();
    });

    it("rejects when the database cannot be opened", async () => {
        const failure = new DOMException("denied", "UnknownError");
        vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
            const request = {};
            queueMicrotask(() => request.onerror({ target: { error: failure } }));
            return request;
        });

        await expect(helpers.openIndexedDB(dbName, "orders")).rejects.toBe(failure);
    });

    it("reads back a record it wrote, by id", async () => {
        await helpers.setDataIndexedDB(dbName, "orders", { id: 7, total: 120 });

        await expect(helpers.getDataIndexedDB(dbName, "orders", 7)).resolves.toEqual({ id: 7, total: 120 });
    });

    it("resolves the key of the record it wrote", async () => {
        await expect(helpers.setDataIndexedDB(dbName, "orders", { id: 7 })).resolves.toBe(7);
    });

    it("overwrites the record with the same id", async () => {
        await helpers.setDataIndexedDB(dbName, "orders", { id: 7, total: 120 });
        await helpers.setDataIndexedDB(dbName, "orders", { id: 7, total: 90 });

        await expect(helpers.getDataIndexedDB(dbName, "orders", 7)).resolves.toEqual({ id: 7, total: 90 });
    });

    it("resolves undefined for a missing record", async () => {
        await expect(helpers.getDataIndexedDB(dbName, "orders", 404)).resolves.toBeUndefined();
    });

    it("rejects a record without an id", async () => {
        await expect(helpers.setDataIndexedDB(dbName, "orders", { total: 120 }))
            .rejects.toMatchObject({ name: "DataError" });
    });

    it("generates the current timestamp as id when it is free", async () => {
        vi.useFakeTimers({ now: NOW, toFake: ["Date"] });

        await expect(helpers.generateUniqueId(dbName, "orders")).resolves.toBe(NOW);
    });

    it("generates the next free id after the timestamps already taken", async () => {
        vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
        await helpers.setDataIndexedDB(dbName, "orders", { id: NOW });
        await helpers.setDataIndexedDB(dbName, "orders", { id: NOW + 1 });

        await expect(helpers.generateUniqueId(dbName, "orders")).resolves.toBe(NOW + 2);
    });

    // Writing the generated id into the caller's object is intended (#94, as for setWithAutoId in #115).
    it("stores a record without id under a generated id, written into the caller's object and resolved (#94)", async () => {
        vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
        const order = { total: 120 };

        await expect(helpers.setDataWithAutoId(dbName, "orders", order)).resolves.toBe(NOW);

        expect(order.id).toBe(NOW);
        await expect(helpers.getDataIndexedDB(dbName, "orders", NOW)).resolves.toEqual({ id: NOW, total: 120 });
    });

    it("keeps the id of a record that already has one and resolves it (#94)", async () => {
        await expect(helpers.setDataWithAutoId(dbName, "orders", { id: 7, total: 120 })).resolves.toBe(7);

        await expect(helpers.getDataIndexedDB(dbName, "orders", 7)).resolves.toEqual({ id: 7, total: 120 });
    });

    it("keeps an id of 0, a valid IndexedDB key (#94)", async () => {
        vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
        const order = { id: 0, total: 120 };

        await expect(helpers.setDataWithAutoId(dbName, "orders", order)).resolves.toBe(0);

        expect(order).toEqual({ id: 0, total: 120 });
        await expect(helpers.getDataIndexedDB(dbName, "orders", 0)).resolves.toEqual({ id: 0, total: 120 });
        await expect(helpers.getDataIndexedDB(dbName, "orders", NOW)).resolves.toBeUndefined();
    });

    it("writes to a second store of the same database (#91)", async () => {
        await helpers.setDataIndexedDB(dbName, "orders", { id: 1 });

        await helpers.setDataIndexedDB(dbName, "customers", { id: 2, name: "Ada" });

        await expect(helpers.getDataIndexedDB(dbName, "customers", 2)).resolves.toEqual({ id: 2, name: "Ada" });
    });

    it("creates two new stores of the same database requested at the same time (#91)", async () => {
        await helpers.setDataIndexedDB(dbName, "orders", { id: 1 });

        await Promise.all([
            helpers.setDataIndexedDB(dbName, "customers", { id: 2 }),
            helpers.setDataIndexedDB(dbName, "invoices", { id: 3 }),
        ]);

        await expect(helpers.getDataIndexedDB(dbName, "customers", 2)).resolves.toEqual({ id: 2 });
        await expect(helpers.getDataIndexedDB(dbName, "invoices", 3)).resolves.toEqual({ id: 3 });
    });

    it("generates an id and writes into a second store of the same database (#91)", async () => {
        vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
        await helpers.setDataIndexedDB(dbName, "orders", { id: NOW });

        await helpers.setDataWithAutoId(dbName, "customers", { name: "Ada" });

        await expect(helpers.getDataIndexedDB(dbName, "customers", NOW)).resolves.toEqual({ id: NOW, name: "Ada" });
    });

    it("creates the store when another tab upgrades the database first (#91)", async () => {
        await helpers.setDataIndexedDB(dbName, "orders", { id: 1 });
        const realOpen = indexedDB.open.bind(indexedDB);
        let otherTabUpgraded = false;
        vi.spyOn(indexedDB, "open").mockImplementation((name, version) => {
            if (version !== undefined && !otherTabUpgraded) {
                otherTabUpgraded = true;
                realOpen(name, 5).onsuccess = (e) => e.target.result.close();
            }
            return realOpen(name, version);
        });

        await helpers.setDataIndexedDB(dbName, "customers", { id: 2 });

        await expect(helpers.getDataIndexedDB(dbName, "customers", 2)).resolves.toEqual({ id: 2 });
    });

    it("rejects adding a store while another connection blocks the upgrade (#91)", async () => {
        const blocker = await new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);
            request.onupgradeneeded = (e) => e.target.result.createObjectStore("orders", { keyPath: "id" });
            request.onsuccess = (e) => resolve(e.target.result);
            request.onerror = (e) => reject(e.target.error);
        });

        await expect(helpers.setDataIndexedDB(dbName, "customers", { id: 2 }))
            .rejects.toMatchObject({ name: "BlockedError" });

        blocker.close();
        await expect(helpers.getDataIndexedDB(dbName, "customers", 2)).resolves.toBeUndefined();
    });

    it("leaves no connection open after reading and writing (#91)", async () => {
        await helpers.setDataIndexedDB(dbName, "orders", { id: 1 });
        await helpers.getDataIndexedDB(dbName, "orders", 1);
        const blocked = vi.fn();

        await new Promise((resolve, reject) => {
            const request = indexedDB.deleteDatabase(dbName);
            request.onblocked = blocked;
            request.onsuccess = resolve;
            request.onerror = (e) => reject(e.target.error);
        });

        expect(blocked).not.toHaveBeenCalled();
    });
});

describe("ConfigProvider date helper", () => {
    it("formats the current date as dd/mm/yyyy hh:mm:ss", async () => {
        stubFetch({ config: DEV_CONFIG });
        const { setCurrentDate } = (await renderLoadedConfig()).current;
        vi.useFakeTimers({ now: new Date(2026, 0, 5, 9, 3, 7), toFake: ["Date"] });

        expect(setCurrentDate()).toBe("05/01/2026 09:03:07");
    });
});
