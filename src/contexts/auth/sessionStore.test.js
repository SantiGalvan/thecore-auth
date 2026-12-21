import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createSessionStore } from "./sessionStore.js";

describe("session store", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("reads the stored session token and user", () => {
        localStorage.setItem("accessToken", JSON.stringify("session-token"));
        localStorage.setItem("user", JSON.stringify({ id: 7 }));
        const store = createSessionStore();

        expect(store.getToken()).toBe("session-token");
        expect(store.getUser()).toEqual({ id: 7 });
    });

    it("reads a missing stored session as null without writing anything", () => {
        const store = createSessionStore();

        expect(store.getToken()).toBeNull();
        expect(store.getUser()).toBeNull();
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(localStorage.getItem("user")).toBeNull();
    });

    it("stores the session token and user it is given, and tells every subscriber", () => {
        const store = createSessionStore();
        const first = vi.fn();
        const second = vi.fn();
        store.subscribe(first);
        store.subscribe(second);

        store.setToken("session-token");
        store.setUser((previous) => ({ ...previous, id: 7 }));

        expect(store.getToken()).toBe("session-token");
        expect(store.getUser()).toEqual({ id: 7 });
        expect(localStorage.getItem("accessToken")).toBe('"session-token"');
        expect(localStorage.getItem("user")).toBe('{"id":7}');
        expect(first).toHaveBeenCalledTimes(2);
        expect(second).toHaveBeenCalledTimes(2);
    });

    it("clears the session token alone, or the whole stored session, and only its keys", () => {
        localStorage.setItem("sessionKey", "kept");
        const store = createSessionStore();
        store.setToken("session-token");
        store.setUser({ id: 7 });
        const subscriber = vi.fn();
        store.subscribe(subscriber);

        store.clearToken();

        expect(store.getToken()).toBeNull();
        expect(store.getUser()).toEqual({ id: 7 });
        expect(subscriber).toHaveBeenCalledTimes(1);

        store.clear();

        expect(store.getUser()).toBeNull();
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(localStorage.getItem("user")).toBeNull();
        expect(localStorage.getItem("sessionKey")).toBe("kept");
        expect(subscriber).toHaveBeenCalledTimes(2);
    });

    it("stops telling a subscriber once it unsubscribes", () => {
        const store = createSessionStore();
        const subscriber = vi.fn();
        const unsubscribe = store.subscribe(subscriber);

        unsubscribe();
        store.setToken("session-token");

        expect(subscriber).not.toHaveBeenCalled();
    });

    it("keeps a value it cannot persist in memory, for every reader, until it can", () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const items = new Map();
        let full = true;
        const storage = {
            getItem: (key) => (items.has(key) ? items.get(key) : null),
            setItem: (key, value) => {
                if (full) throw new Error("QuotaExceededError");
                items.set(key, value);
            },
            removeItem: (key) => items.delete(key),
        };
        const store = createSessionStore(() => storage);

        store.setToken("session-token");

        expect(store.getToken()).toBe("session-token");
        expect(consoleError).toHaveBeenCalledTimes(1);

        store.clear();

        expect(store.getToken()).toBeNull();

        full = false;
        store.setToken("next-token");

        expect(items.get("accessToken")).toBe('"next-token"');
        expect(store.getToken()).toBe("next-token");
    });

    it("reads no session, and writes in memory, when the storage is blocked", () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const blocked = () => { throw new Error("SecurityError"); };
        const store = createSessionStore(() => ({ getItem: blocked, setItem: blocked, removeItem: blocked }));

        expect(store.getToken()).toBeNull();
        expect(store.getUser()).toBeNull();
        // Uno storage bloccato fallisce a ogni render: una sola segnalazione.
        expect(consoleError).toHaveBeenCalledTimes(1);

        store.setUser({ id: 7 });
        expect(store.getUser()).toEqual({ id: 7 });

        store.clear();
        expect(store.getUser()).toBeNull();
    });

    it("reads an unreadable stored value as no session, with one console error", () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        localStorage.setItem("accessToken", "{not json");
        const store = createSessionStore();

        expect(store.getToken()).toBeNull();
        expect(store.getToken()).toBeNull();
        expect(consoleError).toHaveBeenCalledTimes(1);
    });

    describe("changes made in another tab (#441)", () => {
        // Ogni iscrizione si chiude dopo il test, anche se un'asserzione fallisce prima: un listener
        // storage rimasto sul window riceverebbe gli eventi dei test successivi.
        const unsubscribes = [];
        const subscribeFor = (subscribe, listener) => {
            const unsubscribe = subscribe(listener);
            unsubscribes.push(unsubscribe);
            return unsubscribe;
        };

        beforeEach(() => {
            sessionStorage.clear();
        });

        afterEach(() => {
            unsubscribes.splice(0).forEach((unsubscribe) => unsubscribe());
        });

        // Il browser avvisa le altre schede con un evento storage: lo storage della scheda che lo
        // riceve contiene già il nuovo valore.
        const changeInAnotherTab = (key, value, storageArea = localStorage) => {
            if (value === null) storageArea.removeItem(key);
            else storageArea.setItem(key, value);
            window.dispatchEvent(new StorageEvent("storage", { key, newValue: value, storageArea }));
        };

        it("tells every subscriber when another tab changes the session token or the user", () => {
            const store = createSessionStore();
            store.setToken("session-token");
            const subscriber = vi.fn();
            subscribeFor(store.subscribe, subscriber);

            changeInAnotherTab("accessToken", null);

            expect(subscriber).toHaveBeenCalledTimes(1);
            expect(store.getToken()).toBeNull();

            changeInAnotherTab("user", JSON.stringify({ id: 9 }));

            expect(subscriber).toHaveBeenCalledTimes(2);
            expect(store.getUser()).toEqual({ id: 9 });
        });

        it("tells the other-tab subscribers only about changes made in another tab", () => {
            const store = createSessionStore();
            const fromAnotherTab = vi.fn();
            const unsubscribe = subscribeFor(store.subscribeToOtherTabs, fromAnotherTab);

            store.setToken("session-token");
            store.clear();

            expect(fromAnotherTab).not.toHaveBeenCalled();

            changeInAnotherTab("accessToken", JSON.stringify("other-token"));

            expect(fromAnotherTab).toHaveBeenCalledTimes(1);

            unsubscribe();
            changeInAnotherTab("accessToken", null);

            expect(fromAnotherTab).toHaveBeenCalledTimes(1);
        });

        it("tells no one about other keys, about sessionStorage, or after the last subscriber leaves", () => {
            const store = createSessionStore();
            const subscriber = vi.fn();
            const other = vi.fn();
            const unsubscribe = subscribeFor(store.subscribe, subscriber);
            const unsubscribeOther = subscribeFor(store.subscribe, other);

            changeInAnotherTab("sessionKey", "changed");
            changeInAnotherTab("accessToken", JSON.stringify("other-token"), sessionStorage);

            expect(subscriber).not.toHaveBeenCalled();
            expect(store.getToken()).toBeNull();

            unsubscribeOther();
            changeInAnotherTab("accessToken", JSON.stringify("session-token"));

            expect(subscriber).toHaveBeenCalledTimes(1);
            expect(other).not.toHaveBeenCalled();

            unsubscribe();
            changeInAnotherTab("accessToken", null);

            expect(subscriber).toHaveBeenCalledTimes(1);
        });

        it("tells every subscriber when another tab clears the whole storage", () => {
            const store = createSessionStore();
            store.setToken("session-token");
            store.setUser({ id: 7 });
            const subscriber = vi.fn();
            subscribeFor(store.subscribe, subscriber);

            localStorage.clear();
            window.dispatchEvent(new StorageEvent("storage", { key: null, storageArea: localStorage }));

            expect(subscriber).toHaveBeenCalledTimes(1);
            expect(store.getToken()).toBeNull();
            expect(store.getUser()).toBeNull();
        });

        // Lo storage che rifiuta le scritture è il vero localStorage con setItem bloccato, non un fake
        // (testing.md): l'evento storage di jsdom accetta come storageArea solo un vero Storage.
        it("reads the value another tab stored over a value it could not persist", () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            const realSetItem = Storage.prototype.setItem;
            const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("QuotaExceededError");
            });
            const store = createSessionStore();
            store.setToken("unsaved-token");
            subscribeFor(store.subscribe, () => {});
            setItem.mockImplementation(realSetItem);

            changeInAnotherTab("accessToken", JSON.stringify("other-tab-token"));

            expect(store.getToken()).toBe("other-tab-token");
        });
    });
});
