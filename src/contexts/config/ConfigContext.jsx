import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { version as packageVersion } from '../../../package.json';
import ErrorPage from "../../pages/error/ErrorPage";
import { useUserActivity } from "../../hooks/visibility/useUserActivity";

const ConfigContext = createContext();

// Where the device config is stored on the device (#36, ADR 0006).
const DEVICE_CONFIG_DB = "thecore-auth-device-config";
const DEVICE_CONFIG_STORE = "deviceConfig";
// The one record of the store: the device config currently in use.
const DEVICE_CONFIG_ID = "current";

const ConfigProvider = ({ children }) => {

    const activity = useUserActivity();

    const [config, setConfig] = useState({}); // State delle variabili del config e delle funzioni del db
    const [errorShow, setErrorShow] = useState(false);

    const fetchedRef = useRef(false);
    const bundledRef = useRef(null); // The bundled config.json (null when missing), kept to rebuild the effective config
    const hostVersionRef = useRef(null); // The host app's version, read from /package.json once per mount
    const deviceQueueRef = useRef(Promise.resolve()); // Device config saves and clears, run one after the other

    // Messaggio di errore se il file config.json non è stato creato
    const errorMessage = `Creare un file config.json in public per il corretto funzionamento
Esempio di config.json:

{
    "baseUri": "",
    "authenticatedEndpoint": "",
    "usersEndpoint": "",
    "heartbeatEndpoint": "",
    "firstPrivatePath": "",
    "firstPrivateTitle": "",
    "configRoutes": [
        {"path": "", "title": "", "element": ""}
    ],
    "infiniteSession": "" ,
    "timeDeducted": "" ,
    "renewTokenFromResponse": false,
    "alertTimeout": "",
    "axiosTimeout": "" ,
    "axiosErrors": {
        "unauthorized":"",
        "notFound": "",
        "defaultMessage": ""
    },
    "clearLoginFormOnError": "" ,
    "autoLogin": "" ,
    "autoLoginCredentialFallback": "",
    "backendToken": "",
    "isDebug": "",
    "showHeaderButton": "",
    "stopLoaderOnFinish": ""
}`

    // Returns the tab's unique session key, prefixed by the app key when there is one
    const getSessionKey = (appKey) => {
        let id = sessionStorage.getItem("sessionKey");

        if (!id) {
            id = `${appKey ? appKey + "-" : ""}${crypto.randomUUID()}`;
            sessionStorage.setItem("sessionKey", id);
        }

        return id;
    }

    // Restituisce la data e ora corrente formattata come "dd/mm/yyyy hh:mm:ss"
    const setCurrentDate = () => {
        const currentDate = new Date();

        const day = String(currentDate.getDate()).padStart(2, '0');
        const month = String(currentDate.getMonth() + 1).padStart(2, '0');
        const year = currentDate.getFullYear();
        const hours = String(currentDate.getHours()).padStart(2, '0');
        const minutes = String(currentDate.getMinutes()).padStart(2, '0');
        const seconds = String(currentDate.getSeconds()).padStart(2, '0');

        const formattedDate = `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;

        return formattedDate;
    }

    // Opens dbName at the given version (its current one when undefined) and makes sure storeName exists.
    // A store can only be created during a version upgrade, so a missing store reopens the database
    // at the next version (#91).
    const openDatabaseWithStore = (dbName, storeName, version) => {
        return new Promise((resolve, reject) => {

            const request = indexedDB.open(dbName, version);
            let blocked = false;

            request.onupgradeneeded = e => {
                // An upgrade runs only on creation or when the store was missing at the previous version.
                e.target.result.createObjectStore(storeName, { keyPath: "id" });
            }

            // Another connection (another tab, useIndexedDB, a host app) did not close on versionchange:
            // reject instead of waiting for it forever.
            request.onblocked = () => {
                blocked = true;
                reject(new DOMException(`Cannot add the store "${storeName}" to "${dbName}": another connection to it is still open`, "BlockedError"));
            }

            request.onsuccess = e => {
                const db = e.target.result;

                // The upgrade went through after the call was rejected as blocked: nobody holds this connection.
                if (blocked) {
                    db.close();
                    return;
                }

                // Close this connection when another call upgrades the database, so it does not block that upgrade.
                db.onversionchange = () => db.close();

                if (db.objectStoreNames.contains(storeName)) {
                    resolve(db);
                    return;
                }

                const nextVersion = db.version + 1;
                db.close();
                openDatabaseWithStore(dbName, storeName, nextVersion).then(resolve, reject);
            }

            request.onerror = e => {
                // A concurrent call upgraded the database past this version first: start again from its current version.
                if (version !== undefined && e.target.error?.name === "VersionError") {
                    openDatabaseWithStore(dbName, storeName).then(resolve, reject);
                    return;
                }

                reject(e.target.error);
            }
        })
    }

    // Connessione al DB
    const openIndexedDB = (dbName, storeName) => openDatabaseWithStore(dbName, storeName);

    // Richiedi dati
    const getDataIndexedDB = async (dbName, storeName, key) => {


        const db = await openIndexedDB(dbName, storeName);

        return new Promise((resolve, reject) => {
            const request = db.transaction(storeName, "readonly").objectStore(storeName).get(key);

            // The connection closes once the transaction completes (#91).
            db.close();

            request.onsuccess = () => resolve(request.result);

            // Runs only when a real browser aborts the transaction (e.g. QuotaExceededError, storage eviction):
            // jsdom + fake-indexeddb cannot make an issued request fail without mocking IndexedDB.
            /* v8 ignore next -- @preserve */
            request.onerror = e => reject(e.target.error);

        });
    }

    // Modifica dati
    const setDataIndexedDB = async (dbName, storeName, data) => {

        const db = await openIndexedDB(dbName, storeName);

        return new Promise((resolve, reject) => {
            const request = db.transaction(storeName, "readwrite").objectStore(storeName).put(data);

            // The connection closes once the transaction completes (#91).
            db.close();

            request.onsuccess = () => resolve(request.result);

            // Runs only when a real browser aborts the transaction (e.g. QuotaExceededError, storage eviction):
            // jsdom + fake-indexeddb cannot make an issued request fail without mocking IndexedDB.
            /* v8 ignore next -- @preserve */
            request.onerror = e => reject(e.target.error);
        })
    }

    // Generatore di unique id
    const generateUniqueId = async (dbName, storeName) => {
        let uniqueId = Date.now();

        let existingData;
        do {
            existingData = await getDataIndexedDB(dbName, storeName, uniqueId);

            if (existingData) uniqueId++;

        } while (existingData);

        return uniqueId;
    }

    // Writes a record, generating its id when missing
    const setDataWithAutoId = async (dbName, storeName, data) => {

        // 0 is a valid IndexedDB key: keep it, as useIndexedDB's setWithAutoId does (#94)
        if (!data.id && data.id !== 0) data.id = await generateUniqueId(dbName, storeName);

        // Resolves the key the record was stored under, so callers need not read it back from data (#94).
        return setDataIndexedDB(dbName, storeName, data);
    }

    // Reads the host app's version from its /package.json. A failed fetch, a non-2xx answer or a body that
    // is not a JSON object does not block the host app: the version stays undefined and a warning says why (#93).
    const fetchHostAppVersion = async () => {
        try {
            const res = await fetch('/package.json');
            if (!res.ok) throw new Error(`/package.json answered ${res.status}`);

            const data = await res.json();
            if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("/package.json is not a JSON object");

            return data.version;
        } catch (err) {
            console.warn("Could not read the host app's package.json: version is undefined.", err);
        }
    }

    // Reads the stored device config; null when none is stored. Opens the database without creating it,
    // so a host app that never saves a device config gets no database. Without IndexedDB nothing can have
    // been stored, so there is no device config either.
    const readDeviceConfig = () => new Promise((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
            resolve(null);
            return;
        }

        const request = indexedDB.open(DEVICE_CONFIG_DB);

        // The database does not exist yet: cancel its creation.
        request.onupgradeneeded = e => e.target.transaction.abort();

        request.onsuccess = e => {
            const db = e.target.result;

            if (!db.objectStoreNames.contains(DEVICE_CONFIG_STORE)) {
                db.close();
                resolve(null);
                return;
            }

            const get = db.transaction(DEVICE_CONFIG_STORE, "readonly").objectStore(DEVICE_CONFIG_STORE).get(DEVICE_CONFIG_ID);
            db.close();

            get.onsuccess = () => resolve(get.result?.config ?? null);

            // Runs only when a real browser aborts the transaction: see getDataIndexedDB.
            /* v8 ignore next -- @preserve */
            get.onerror = ev => reject(ev.target.error);
        }

        request.onerror = e => {
            // The creation cancelled by onupgradeneeded: nothing was ever stored. Any other error comes
            // only from a real browser failing to open an existing database (e.g. UnknownError on a
            // corrupt profile): fake-indexeddb cannot produce one without mocking IndexedDB.
            /* v8 ignore else -- @preserve */
            if (e.target.error.name === "AbortError") {
                e.preventDefault();
                resolve(null);
            } else {
                reject(e.target.error);
            }
        }
    });

    // Removes the stored device config.
    const deleteDeviceConfig = async () => {
        const db = await openIndexedDB(DEVICE_CONFIG_DB, DEVICE_CONFIG_STORE);

        return new Promise((resolve, reject) => {
            const request = db.transaction(DEVICE_CONFIG_STORE, "readwrite").objectStore(DEVICE_CONFIG_STORE).delete(DEVICE_CONFIG_ID);

            // The connection closes once the transaction completes (#91).
            db.close();

            request.onsuccess = () => resolve();

            // Runs only when a real browser aborts the transaction: see getDataIndexedDB.
            /* v8 ignore next -- @preserve */
            request.onerror = e => reject(e.target.error);
        });
    }

    // Builds the effective config: the device config laid over the bundled config, shallowly (ADR 0006).
    // Values ConfigProvider computes or injects always win over both. With neither config there is
    // nothing to run the host app on: the configuration error page shows.
    const applyConfig = async (bundled, device) => {
        if (!bundled && !device) {
            setConfig({});
            setErrorShow(true);
            return;
        }

        const injected = {
            openIndexedDB,
            getDataIndexedDB,
            setDataIndexedDB,
            generateUniqueId,
            setDataWithAutoId,
            setCurrentDate,
            deviceConfig: device,
            saveDeviceConfig,
            clearDeviceConfig
        }
        const computedKeys = [...Object.keys(injected), "version", "sessionKey", "activity"];

        const deviceKeys = Object.fromEntries(Object.entries(device ?? {}).filter(([key]) => !computedKeys.includes(key)));
        const data = { ...bundled, ...deviceKeys };

        if (!data.isDevelopment) hostVersionRef.current ??= fetchHostAppVersion();
        const version = data.isDevelopment ? packageVersion : await hostVersionRef.current;

        const newData = { ...data, version, ...injected };

        if (data.hasSessionKey) {
            newData.sessionKey = getSessionKey(data.appKey);
        }

        setConfig(newData);
    }

    // Runs device config changes one after the other, so they apply in the order the host app calls them.
    const enqueueDeviceChange = (change) => {
        const run = deviceQueueRef.current.then(change);
        deviceQueueRef.current = run.catch(() => {});
        return run;
    }

    // Turns a picked file, a JSON string or an object into a device config, rejecting anything that is not a JSON object.
    const parseDeviceConfig = async (input) => {
        const parsed = input instanceof Blob
            ? JSON.parse(await input.text())
            : typeof input === "string" ? JSON.parse(input) : input;

        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            throw new TypeError("The device config must be a JSON object");
        }

        return parsed;
    }

    // Stores a device config on this device and applies it at once, without a reload. Rejects, storing
    // nothing, when the input is not a JSON object.
    const saveDeviceConfig = (input) => enqueueDeviceChange(async () => {
        const device = await parseDeviceConfig(input);

        await setDataIndexedDB(DEVICE_CONFIG_DB, DEVICE_CONFIG_STORE, { id: DEVICE_CONFIG_ID, config: device });

        await applyConfig(bundledRef.current, device);
    });

    // Removes the device config from this device and goes back to the bundled config at once.
    const clearDeviceConfig = () => enqueueDeviceChange(async () => {
        await deleteDeviceConfig();

        await applyConfig(bundledRef.current, null);
    });

    // Raccolta delle variabili del config.json e aggiunta delle funzioni
    const fetchConfig = async () => {

        const [bundledResult, deviceResult] = await Promise.allSettled([
            fetch('/config.json').then(res => res.json()),
            readDeviceConfig()
        ]);

        // A device config that cannot be read does not block the host app: the bundled config applies alone.
        if (deviceResult.status === "rejected") {
            console.warn("Could not read the device config: the bundled config.json applies alone.", deviceResult.reason);
        }

        const device = deviceResult.status === "fulfilled" ? deviceResult.value : null;

        if (bundledResult.status === "rejected") {
            // A device config is enough on its own; the error page appears only when both are missing.
            if (device) console.warn("Could not read the bundled config.json: the device config applies alone.", bundledResult.reason);
            else console.error(bundledResult.reason);
        }

        bundledRef.current = bundledResult.status === "fulfilled" ? bundledResult.value : null;

        await applyConfig(bundledRef.current, device);
    }

    useEffect(() => {
        if (fetchedRef.current) return;
        fetchedRef.current = true;

        fetchConfig();
    }, []);

    // activity is merged at render time, not stored in config: it changes after config.json is loaded (#90).
    const value = useMemo(() => ({ ...config, activity }), [config, activity]);

    // Check per il controllo dell'effettivo arrivo dei dati dal config.json
    if (Object.keys(config).length === 0) {
        return (<ErrorPage errorShow={errorShow} errorMessage={errorMessage} />)
    }

    return (
        <ConfigContext.Provider value={value}>
            {children}
        </ConfigContext.Provider>
    )
}

const useConfig = () => {
    const value = useContext(ConfigContext);

    if (value === undefined) throw new Error('Non puoi leggere i config');

    return value;
}

export { ConfigProvider, useConfig }