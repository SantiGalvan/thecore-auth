import { useEffect, useRef, useCallback, useState } from "react";

const useIndexedDB = (dbName, storeName, version = 1) => {

    const dbRef = useRef(null);
    const [isReady, setIsReady] = useState(false);

    //* Recupera un record dallo store tramite chiave primaria
    const get = useCallback((key) => {
        return new Promise((resolve, reject) => {
            if (!dbRef.current) {
                reject("DB non pronto");
                return;
            }

            const tx = dbRef.current.transaction(storeName, "readonly");
            const store = tx.objectStore(storeName);
            const req = store.get(key);

            req.onsuccess = () => resolve(req.result);
            req.onerror = e => reject(e.target.error);
        });
    }, [storeName]);

    //* Recupera tutti i record dallo store corrente
    const getAll = useCallback(() => {
        return new Promise((resolve, reject) => {
            if (!dbRef.current) return reject("DB non pronto");
            const tx = dbRef.current.transaction(storeName, "readonly");
            const store = tx.objectStore(storeName);
            const req = store.getAll();
            req.onsuccess = () => resolve(req.result);
            req.onerror = e => reject(e.target.error);
        });
    }, [storeName]);

    //* Inserisce o aggiorna un record nello store (nel parametro va passato anche l'id)
    const set = useCallback((data) => {
        return new Promise((resolve, reject) => {
            if (!dbRef.current) {
                reject("DB non pronto");
                return;
            }

            const tx = dbRef.current.transaction(storeName, "readwrite");
            const store = tx.objectStore(storeName);
            const req = store.put(data);

            req.onsuccess = () => resolve(req.result);
            req.onerror = e => reject(e.target.error);
        });
    }, [storeName]);

    //* Genera un ID univoco verificando l'assenza nello store
    const generateUniqueId = useCallback(async () => {
        let id = Date.now();

        while (await get(id)) {
            id++;
        }

        return id;
    }, [get]);

    //* Inserisce un record assegnando automaticamente un ID se assente
    const setWithAutoId = useCallback(async (data) => {
        // 0 is a valid IndexedDB key: keep it (#114)
        if (!data.id && data.id !== 0) {
            data.id = await generateUniqueId();
        }
        return set(data);
    }, [generateUniqueId, set]);

    //* Elimina un record dallo store tramite id
    const remove = useCallback((id) => {
        return new Promise((resolve, reject) => {
            if (!dbRef.current) {
                reject("DB non pronto");
                return;
            }

            const tx = dbRef.current.transaction(storeName, "readwrite");
            const store = tx.objectStore(storeName);
            const req = store.delete(id);

            req.onsuccess = () => resolve(true);
            req.onerror = e => reject(e.target.error);
        });
    }, [storeName]);

    //* Elimina tutti i record dallo store corrente
    const clear = useCallback(() => {
        return new Promise((resolve, reject) => {
            if (!dbRef.current) {
                reject("DB non pronto");
                return;
            }

            const tx = dbRef.current.transaction(storeName, "readwrite");
            const store = tx.objectStore(storeName);
            const req = store.clear();

            req.onsuccess = () => resolve(true);
            req.onerror = e => reject(e.target.error);
        });
    }, [storeName]);

    //* Apre la connessione a IndexedDB e inizializza lo store se necessario
    useEffect(() => {
        let active = true;

        // Opens dbName at openVersion (its current one when undefined) and makes sure storeName exists.
        // A store can only be created during a version upgrade, so a missing store reopens the database
        // at the next version (#112).
        const connect = (openVersion) => {
            const request = indexedDB.open(dbName, openVersion);

            request.onupgradeneeded = e => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(storeName)) {
                    db.createObjectStore(storeName, { keyPath: "id" });
                }
            };

            // Another connection (another tab, the host app) did not close on versionchange:
            // the upgrade waits until it does, so say why the hook is not ready yet.
            request.onblocked = () => {
                console.warn(`IndexedDB: adding the store "${storeName}" to "${dbName}" waits for another open connection to close`);
            };

            request.onsuccess = e => {
                const db = e.target.result;

                // This effect was cleaned up (unmount, or new dbName/storeName/version) while the request was pending (#111).
                if (!active) {
                    db.close();
                    return;
                }

                if (!db.objectStoreNames.contains(storeName)) {
                    const nextVersion = db.version + 1;
                    db.close();
                    connect(nextVersion);
                    return;
                }

                // Another hook on the same database adds its store: let the upgrade through,
                // then reopen at the new version (#112).
                db.onversionchange = ev => {
                    // A deleteDatabase keeps waiting for the unmount, as before.
                    if (ev.newVersion === null) return;
                    db.close();
                    dbRef.current = null;
                    setIsReady(false);
                    connect();
                };

                dbRef.current = db;
                setIsReady(true); // ✅ React sa che il DB è pronto
            };

            request.onerror = e => {
                // The database is already past the requested version (another store was added): open its current one.
                if (openVersion !== undefined && e.target.error?.name === "VersionError") {
                    connect();
                    return;
                }

                console.error("IndexedDB error", e.target.error);
            };
        };

        connect(version);

        return () => {
            active = false;
            dbRef.current?.close();
            // Not ready until the next connection opens: operations reject with "DB non pronto" (#115).
            dbRef.current = null;
            setIsReady(false);
        };
    }, [dbName, storeName, version]);

    return {
        get,
        getAll,
        set,
        setWithAutoId,
        remove,
        clear,
        isReady
    };
};

export { useIndexedDB };