import "fake-indexeddb/auto";
import { describe, it, expect, vi, afterEach } from "vitest";
import { StrictMode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { useIndexedDB } from "./useIndexedDB";

// fake-indexeddb conserva i suoi database per tutto il file: ogni test apre il proprio.
let dbCount = 0;
const freshDbName = () => `test-db-${++dbCount}`;

const renderOpenDb = async (dbName = freshDbName(), storeName = "notes", version) => {
    const hook = renderHook(() => useIndexedDB(dbName, storeName, version));
    await waitFor(() => expect(hook.result.current.isReady).toBe(true));
    return hook;
};

// Risolve "deleted" quando il database non c'è più, "blocked" se una connessione è ancora aperta.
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
            const failure = new DOMException("denied", "UnknownError");
            vi.spyOn(indexedDB, "open").mockImplementation(() => {
                const request = {};
                queueMicrotask(() => request.onerror({ target: { error: failure } }));
                return request;
            });

            const { result } = renderHook(() => useIndexedDB(freshDbName(), "notes"));

            await waitFor(() => expect(errorSpy).toHaveBeenCalledWith("IndexedDB error", failure));
            expect(result.current.isReady).toBe(false);
            await expect(result.current.getAll()).rejects.toBe("DB non pronto");
        });

        it("opens the current version when the database is already past the requested one", async () => {
            const dbName = freshDbName();
            const newer = await renderOpenDb(dbName, "notes", 2);
            await newer.result.current.set({ id: 1, text: "first" });
            newer.unmount();

            const { result } = await renderOpenDb(dbName, "notes", 1);

            await expect(result.current.get(1)).resolves.toEqual({ id: 1, text: "first" });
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
        // Un IndexedDB conforme raramente fa fallire una richiesta in modo asincrono (un errore di disco o di quota):
        // il metodo dello store restituisce una richiesta che invece emette il suo evento error.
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

        it("keeps an id of 0 (#114)", async () => {
            const { result } = await renderOpenDb();

            await expect(result.current.setWithAutoId({ id: 0, text: "zero" })).resolves.toBe(0);

            await expect(result.current.get(0)).resolves.toEqual({ id: 0, text: "zero" });
        });

        it("writes the generated id into the record it receives (#115)", async () => {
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
        it("keeps the connection open while the database is being deleted", async () => {
            // Mantenuto di proposito da prima di #112: chiudere ricreerebbe il database cancellato
            // alla riconnessione o lascerebbe un hook che sembra pronto su una connessione chiusa.
            const dbName = freshDbName();
            const { result } = await renderOpenDb(dbName);

            await expect(deleteDb(dbName)).resolves.toBe("blocked");

            expect(result.current.isReady).toBe(true);
            await expect(result.current.getAll()).resolves.toEqual([]);
        });

        it("closes the connection on unmount", async () => {
            const dbName = freshDbName();
            const { unmount } = await renderOpenDb(dbName);

            unmount();

            await expect(deleteDb(dbName)).resolves.toBe("deleted");
        });

        it("closes the connection when unmounted before the database opens (#111)", async () => {
            const dbName = freshDbName();
            const { unmount } = renderHook(() => useIndexedDB(dbName, "notes"));

            unmount();

            await expect(deleteDb(dbName)).resolves.toBe("deleted");
        });

        it("closes the connection on unmount under StrictMode (#111)", async () => {
            const dbName = freshDbName();
            const hook = renderHook(() => useIndexedDB(dbName, "notes"), { wrapper: StrictMode });
            await waitFor(() => expect(hook.result.current.isReady).toBe(true));

            hook.unmount();

            await expect(deleteDb(dbName)).resolves.toBe("deleted");
        });
    });

    describe("database change", () => {
        it("is not ready and rejects with \"DB non pronto\" while the new database opens (#115)", async () => {
            const hook = renderHook(({ dbName }) => useIndexedDB(dbName, "notes"), {
                initialProps: { dbName: freshDbName() },
            });
            await waitFor(() => expect(hook.result.current.isReady).toBe(true));

            hook.rerender({ dbName: freshDbName() });

            expect(hook.result.current.isReady).toBe(false);
            await expect(hook.result.current.getAll()).rejects.toBe("DB non pronto");
        });

        it("is ready on the new database once it opens (#115)", async () => {
            const firstDb = freshDbName();
            const hook = renderHook(({ dbName }) => useIndexedDB(dbName, "notes"), {
                initialProps: { dbName: firstDb },
            });
            await waitFor(() => expect(hook.result.current.isReady).toBe(true));
            await hook.result.current.set({ id: 1, text: "first database" });

            hook.rerender({ dbName: freshDbName() });

            await waitFor(() => expect(hook.result.current.isReady).toBe(true));
            await expect(hook.result.current.getAll()).resolves.toEqual([]);
        });

        it("is not ready while a new store of the same database is added, then ready on it (#115)", async () => {
            const dbName = freshDbName();
            const hook = renderHook(({ storeName }) => useIndexedDB(dbName, storeName), {
                initialProps: { storeName: "notes" },
            });
            await waitFor(() => expect(hook.result.current.isReady).toBe(true));

            hook.rerender({ storeName: "tags" });

            expect(hook.result.current.isReady).toBe(false);
            await expect(hook.result.current.getAll()).rejects.toBe("DB non pronto");
            await waitFor(() => expect(hook.result.current.isReady).toBe(true));
            await hook.result.current.set({ id: 1, label: "work" });
            await expect(hook.result.current.get(1)).resolves.toEqual({ id: 1, label: "work" });
        });
    });

    describe("several stores", () => {
        it("creates each store when two hooks share a database (#112)", async () => {
            const dbName = freshDbName();
            await renderOpenDb(dbName, "notes");
            const { result: tags } = await renderOpenDb(dbName, "tags");

            await tags.current.set({ id: 1, label: "work" });

            await expect(tags.current.get(1)).resolves.toEqual({ id: 1, label: "work" });
        });

        it("keeps the first hook working after a second store is added (#112)", async () => {
            const dbName = freshDbName();
            const { result: notes } = await renderOpenDb(dbName, "notes");
            await notes.current.set({ id: 1, text: "first" });
            await renderOpenDb(dbName, "tags");

            await waitFor(() => expect(notes.current.isReady).toBe(true));
            await notes.current.set({ id: 2, text: "second" });

            await expect(notes.current.getAll()).resolves.toEqual([
                { id: 1, text: "first" },
                { id: 2, text: "second" },
            ]);
        });

        it("reopens both stores after a remount (#112)", async () => {
            const dbName = freshDbName();
            const notes = await renderOpenDb(dbName, "notes");
            const tags = await renderOpenDb(dbName, "tags");
            await waitFor(() => expect(notes.result.current.isReady).toBe(true));
            await notes.result.current.set({ id: 1, text: "note" });
            await tags.result.current.set({ id: 1, label: "work" });
            notes.unmount();
            tags.unmount();

            const { result: notesAgain } = await renderOpenDb(dbName, "notes");
            const { result: tagsAgain } = await renderOpenDb(dbName, "tags");

            await waitFor(() => expect(notesAgain.current.isReady).toBe(true));
            await expect(notesAgain.current.get(1)).resolves.toEqual({ id: 1, text: "note" });
            await expect(tagsAgain.current.get(1)).resolves.toEqual({ id: 1, label: "work" });
        });

        it("warns and waits while another connection blocks adding the store (#112)", async () => {
            const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
            const dbName = freshDbName();
            const blocker = await new Promise((resolve, reject) => {
                const request = indexedDB.open(dbName, 1);
                request.onupgradeneeded = (e) => e.target.result.createObjectStore("notes", { keyPath: "id" });
                request.onsuccess = (e) => resolve(e.target.result);
                request.onerror = (e) => reject(e.target.error);
            });

            const { result } = renderHook(() => useIndexedDB(dbName, "tags"));

            await waitFor(() => expect(warnSpy).toHaveBeenCalledWith(
                expect.stringContaining(`"tags"`),
            ));
            expect(result.current.isReady).toBe(false);

            blocker.close();
            await waitFor(() => expect(result.current.isReady).toBe(true));
            await result.current.set({ id: 1, label: "work" });
            await expect(result.current.get(1)).resolves.toEqual({ id: 1, label: "work" });
        });

        it("creates both stores when two hooks mount together under StrictMode (#112)", async () => {
            const dbName = freshDbName();
            const { result } = renderHook(() => ({
                notes: useIndexedDB(dbName, "notes"),
                tags: useIndexedDB(dbName, "tags"),
            }), { wrapper: StrictMode });
            await waitFor(() => {
                expect(result.current.notes.isReady).toBe(true);
                expect(result.current.tags.isReady).toBe(true);
            });

            await result.current.notes.set({ id: 1, text: "note" });
            await result.current.tags.set({ id: 1, label: "work" });

            await expect(result.current.notes.get(1)).resolves.toEqual({ id: 1, text: "note" });
            await expect(result.current.tags.get(1)).resolves.toEqual({ id: 1, label: "work" });
        });
    });
});
