// La stored session (#440): session token o backend token e user salvati sul device. Questo module è
// l'unico punto che legge, scrive e cancella le loro chiavi; chi si iscrive viene avvisato di ogni
// cambio, così ogni useAuthStorage, AuthProvider e gli interceptor vedono la stessa copia.
// Interno: non è esportato da src/index.js.

const TOKEN_KEY = "accessToken";
const USER_KEY = "user";

// Lo storage è letto al momento dell'uso, non alla creazione: i test possono sostituirlo.
const defaultStorage = () => globalThis.localStorage;

export const createSessionStore = (getStorage = defaultStorage) => {

    // Ultimo valore grezzo letto per chiave e il suo valore decodificato: la stessa stringa dà lo
    // stesso valore (identità stabile per useSyncExternalStore) e un valore illeggibile si segnala una volta.
    const decoded = new Map();

    // Valori grezzi che lo storage non ha accettato (pieno o bloccato): valgono al posto dello
    // storage finché una scrittura o una cancellazione non riesce. null = chiave assente.
    const unsaved = new Map();
    let readFailureLogged = false;

    const readRaw = (key) => {
        if (unsaved.has(key)) return unsaved.get(key);
        try {
            return getStorage().getItem(key);
        } catch (error) {
            // Uno storage bloccato fallisce a ogni render: si segnala una volta sola.
            if (!readFailureLogged) console.error("[Auth]: Lettura della sessione salvata non riuscita:", error?.message);
            readFailureLogged = true;
            return null;
        }
    };

    // Applica una modifica allo storage; se fallisce, il valore resta in memoria per ogni lettore.
    const persist = (key, raw, apply) => {
        try {
            apply(getStorage());
            unsaved.delete(key);
        } catch (error) {
            console.error("[Auth]: Salvataggio della sessione non riuscito, resta solo in memoria:", error?.message);
            unsaved.set(key, raw);
        }
    };

    const read = (key) => {
        const raw = readRaw(key);
        const cached = decoded.get(key);
        if (cached && cached.raw === raw) return cached.value;

        let value = null;
        if (raw !== null) {
            try {
                value = JSON.parse(raw);
            } catch {
                // Un valore illeggibile vale "nessuna sessione"; il valore non si scrive in console.
                console.error(`[Auth]: Valore illeggibile nella sessione salvata (${key}): considerato assente.`);
            }
        }

        decoded.set(key, { raw, value });
        return value;
    };

    const listeners = new Set();
    // Chi vuole sapere solo dei cambi fatti in un'altra scheda (#441): AuthProvider reagisce a quelli
    // senza cambiare il comportamento della scheda che scrive.
    const otherTabListeners = new Set();
    const notify = () => listeners.forEach((listener) => listener());

    // Un'altra scheda dello stesso browser ha cambiato la stored session (#441): il browser lo
    // segnala con l'evento storage, mai alla scheda che scrive. key null = localStorage.clear().
    const onStorage = (event) => {
        if (event.key !== null && event.key !== TOKEN_KEY && event.key !== USER_KEY) return;
        // Un evento storage arriva solo da uno storage che si può leggere: getStorage() qui non fallisce.
        if (event.storageArea !== getStorage()) return;

        // Lo storage ora contiene il valore scritto dall'altra scheda: vale più di quello rimasto in memoria.
        if (event.key === null) unsaved.clear();
        else unsaved.delete(event.key);
        notify();
        otherTabListeners.forEach((listener) => listener());
    };

    // Il listener sul window resta attivo solo finché c'è almeno un iscritto, di uno dei due insiemi.
    const hasSubscribers = () => listeners.size > 0 || otherTabListeners.size > 0;
    const subscribeTo = (subscribers) => (listener) => {
        if (!hasSubscribers()) globalThis.addEventListener("storage", onStorage);
        subscribers.add(listener);
        return () => {
            subscribers.delete(listener);
            if (!hasSubscribers()) globalThis.removeEventListener("storage", onStorage);
        };
    };

    const subscribe = subscribeTo(listeners);

    // Accetta un valore o un updater (valore precedente → nuovo), come il setter di useState.
    const write = (key, value) => {
        const next = typeof value === "function" ? value(read(key)) : value;
        const raw = JSON.stringify(next);
        persist(key, raw, (storage) => storage.setItem(key, raw));
        notify();
    };

    const remove = (...keys) => {
        keys.forEach((key) => persist(key, null, (storage) => storage.removeItem(key)));
        notify();
    };

    return {
        getToken: () => read(TOKEN_KEY),
        getUser: () => read(USER_KEY),
        setToken: (value) => write(TOKEN_KEY, value),
        setUser: (value) => write(USER_KEY, value),
        // Il 401 cancella solo la credenziale rifiutata: lo user resta fino al logout.
        clearToken: () => remove(TOKEN_KEY),
        clear: () => remove(TOKEN_KEY, USER_KEY),
        subscribe,
        subscribeToOtherTabs: subscribeTo(otherTabListeners),
    };
};

// L'istanza sul localStorage condivisa da tutto il package.
export const sessionStore = createSessionStore();
