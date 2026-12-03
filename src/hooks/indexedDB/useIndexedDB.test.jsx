import "fake-indexeddb/auto";
import { describe, it, expect, vi, afterEach } from "vitest";
import { StrictMode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { useIndexedDB } from "./useIndexedDB";

// fake-indexeddb keeps its databases for the whole file: each test opens its own.
let dbCount = 0;
const freshDbName = () => `test-db-${++dbCount}`;

const renderOpenDb = async (dbName = freshDbName(), storeName = "notes", version) => {
    const hook = renderHook(() => useIndexedDB(dbName, storeName, version));
    await waitFor(() => expect(hook.result.current.isReady).toBe(true));
    return hook;
};

// Resolves "deleted" once the database is gone, "blocked" if a connection is still open.
const deleteDb = (dbName) =>
    new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(dbName);
        request.onsuccess = () => resolve("deleted");
        request.onblocked = () => resolve("blocked");
        request.onerror = () => reject(request.error);
    });

describe("useIndexedDB", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("open", () => {
        it("is not ready until the database is open, then becomes ready", async () => {
            const { result } = renderHook(() => useIndexedDB(freshDbName(), "notes"));

            expect(result.current.isReady).toBe(false);
            await waitFor(() => expect(result.current.isReady).toBe(true));
        });

        it("rejects every operation with \"DB non pronto\" before the database is open", async () => {
            const { result } = renderHook(() => useIndexedDB(freshDbName(), "notes"));
            const { get, getAll, set, setWithAutoId, remove, clear } = result.current;

            await expect(get(1)).rejects.toBe("DB non pronto");
            await expect(getAll()).rejects.toBe("DB non pronto");
            await expect(set({ id: 1 })).rejects.toBe("DB non pronto");
            await expect(setWithAutoId({ text: "a" })).rejects.toBe("DB non pronto");
            await expect(remove(1)).rejects.toBe("DB non pronto");
            await expect(clear()).rejects.toBe("DB non pronto");
        });

        it("logs the error and never becomes ready when the database cannot be opened", async () => {
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
            const dbName = freshDbName();
            const newer = await renderOpenDb(dbName, "notes", 2);
            newer.unmount();

            // Opening an older version than the stored one fails with a VersionError.
            const { result } = renderHook(() => useIndexedDB(dbName, "notes", 1));

            await waitFor(() => expect(errorSpy).toHaveBeenCalledWith(
                "IndexedDB error",
                expect.objectContaining({ name: "VersionError" }),
            ));
            expect(result.current.isReady).toBe(false);
            await expect(result.current.getAll()).rejects.toBe("DB non pronto");
        });
    });

    describe("read and write", () => {
        it("stores a record and reads it back by id", async () => {
            const { result } = await renderOpenDb();

            await expect(result.current.set({ id: 1, text: "first" })).resolves.toBe(1);

            await expect(result.current.get(1)).resolves.toEqual({ id: 1, text: "first" });
        });

        it("resolves undefined for an id that is not stored", async () => {
            const { result } = await renderOpenDb();

            await expect(result.current.get(404)).resolves.toBeUndefined();
        });

        it("replaces the record with the same id", async () => {
            const { result } = await renderOpenDb();

            await result.current.set({ id: 1, text: "first" });
            await result.current.set({ id: 1, text: "edited" });

            await expect(result.current.getAll()).resolves.toEqual([{ id: 1, text: "edited" }]);
        });

        it("returns all stored records", async () => {
            const { result } = await renderOpenDb();

            await result.current.set({ id: 1, text: "first" });
            await result.current.set({ id: 2, text: "second" });

            await expect(result.current.getAll()).resolves.toEqual([
                { id: 1, text: "first" },
                { id: 2, text: "second" },
            ]);
        });

        it("rejects a record without an id", async () => {
            const { result } = await renderOpenDb();

            await expect(result.current.set({ text: "no id" })).rejects.toMatchObject({ name: "DataError" });
        });

        it("keeps the records across a remount", async () => {
            const dbName = freshDbName();
            const first = await renderOpenDb(dbName);
            await first.result.current.set({ id: 1, text: "first" });
            first.unmount();

            const { result } = await renderOpenDb(dbName);

            await expect(result.current.get(1)).resolves.toEqual({ id: 1, text: "first" });
        });

        it("keeps the records when the database version is raised", async () => {
            const dbName = freshDbName();
            const first = await renderOpenDb(dbName, "notes", 1);
            await first.result.current.set({ id: 1, text: "first" });
            first.unmount();

            const { result } = await renderOpenDb(dbName, "notes", 2);

            await expect(result.current.get(1)).resolves.toEqual({ id: 1, text: "first" });
        });
    });

    describe("failed requests", () => {
        // A conforming IndexedDB rarely fails a request asynchronously (a disk or quota error):
        // the store method returns a request that fires its error event instead.
        const failRequestsOf = (method) => {
            const error = new DOMException("Disk failure", "UnknownError");
            vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(() => {
                const request = {};
                queueMicrotask(() => request.onerror({ target: { error } }));
                return request;
            });
            return error;
        };

        it.each([
            ["get", (db) => db.get(1)],
            ["getAll", (db) => db.getAll()],
            ["put", (db) => db.set({ id: 1 })],
            ["delete", (db) => db.remove(1)],
            ["clear", (db) => db.clear()],
        ])("rejects with the request error when %s fails", async (method, call) => {
            const { result } = await renderOpenDb();
            const error = failRequestsOf(method);

            await expect(call(result.current)).rejects.toBe(error);
        });
    });

    describe("setWithAutoId", () => {
        it("assigns the current timestamp as id when the record has none", async () => {
            const { result } = await renderOpenDb();
            vi.spyOn(Date, "now").mockReturnValue(1000);

            await expect(result.current.setWithAutoId({ text: "auto" })).resolves.toBe(1000);

            await expect(result.current.get(1000)).resolves.toEqual({ id: 1000, text: "auto" });
        });

        it("moves to the next free id when the timestamp is already taken", async () => {
            const { result } = await renderOpenDb();
            await result.current.set({ id: 1000, text: "taken" });
            await result.current.set({ id: 1001, text: "taken too" });
            vi.spyOn(Date, "now").mockReturnValue(1000);

            await expect(result.current.setWithAutoId({ text: "auto" })).resolves.toBe(1002);
        });

        it.fails("keeps an id of 0 (#114)", async () => {
            const { result } = await renderOpenDb();

            await expect(result.current.setWithAutoId({ id: 0, text: "zero" })).resolves.toBe(0);
        });

        it("writes the generated id into the record it receives", async () => {
            // Current behavior, intent unclear: #115
            const { result } = await renderOpenDb();
            vi.spyOn(Date, "now").mockReturnValue(1000);
            const record = { text: "auto" };

            await result.current.setWithAutoId(record);

            expect(record).toEqual({ id: 1000, text: "auto" });
        });

        it("keeps the id the record already has", async () => {
            const { result } = await renderOpenDb();

            await expect(result.current.setWithAutoId({ id: 5, text: "own id" })).resolves.toBe(5);
        });
    });

    describe("delete", () => {
        it("removes one record by id", async () => {
            const { result } = await renderOpenDb();
            await result.current.set({ id: 1, text: "first" });
            await result.current.set({ id: 2, text: "second" });

            await expect(result.current.remove(1)).resolves.toBe(true);

            await expect(result.current.getAll()).resolves.toEqual([{ id: 2, text: "second" }]);
        });

        it("removes every record of the store", async () => {
            const { result } = await renderOpenDb();
            await result.current.set({ id: 1, text: "first" });
            await result.current.set({ id: 2, text: "second" });

            await expect(result.current.clear()).resolves.toBe(true);

            await expect(result.current.getAll()).resolves.toEqual([]);
        });
    });

    describe("close", () => {
        it("closes the connection on unmount", async () => {
            const dbName = freshDbName();
            const { unmount } = await renderOpenDb(dbName);

            unmount();

            await expect(deleteDb(dbName)).resolves.toBe("deleted");
        });

        it.fails("closes the connection when unmounted before the database opens (#111)", async () => {
            const dbName = freshDbName();
            const { unmount } = renderHook(() => useIndexedDB(dbName, "notes"));

            unmount();

            await expect(deleteDb(dbName)).resolves.toBe("deleted");
        });

        it.fails("closes the connection on unmount under StrictMode (#111)", async () => {
            const dbName = freshDbName();
            const hook = renderHook(() => useIndexedDB(dbName, "notes"), { wrapper: StrictMode });
            await waitFor(() => expect(hook.result.current.isReady).toBe(true));

            hook.unmount();

            await expect(deleteDb(dbName)).resolves.toBe("deleted");
        });
    });

    describe("database change", () => {
        it("stays ready and rejects with InvalidStateError while the new database opens", async () => {
            // Current behavior, intent unclear: #115
            const hook = renderHook(({ dbName }) => useIndexedDB(dbName, "notes"), {
                initialProps: { dbName: freshDbName() },
            });
            await waitFor(() => expect(hook.result.current.isReady).toBe(true));

            hook.rerender({ dbName: freshDbName() });

            expect(hook.result.current.isReady).toBe(true);
            await expect(hook.result.current.getAll()).rejects.toMatchObject({ name: "InvalidStateError" });
        });
    });

    describe("several stores", () => {
        it.fails("creates each store when two hooks share a database (#112)", async () => {
            const dbName = freshDbName();
            await renderOpenDb(dbName, "notes");
            const { result: tags } = await renderOpenDb(dbName, "tags");

            await tags.current.set({ id: 1, label: "work" });

            await expect(tags.current.get(1)).resolves.toEqual({ id: 1, label: "work" });
        });
    });
});
