import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { version as packageVersion } from '../../../package.json';
import ErrorPage from "../../pages/error/ErrorPage";
import { useUserActivity } from "../../hooks/visibility/useUserActivity";

const ConfigContext = createContext();

const ConfigProvider = ({ children }) => {

    const activity = useUserActivity();

    const [config, setConfig] = useState({}); // State delle variabili del config e delle funzioni del db
    const [errorShow, setErrorShow] = useState(false);

    const fetchedRef = useRef(false);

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

    // Restituisce una session key unica e opzionalmente prefissata dall'app, creandola solo se hasSessionKey è true
    const getSessionKey = (hasSessionKey, appKey) => {
        if (!hasSessionKey) return null;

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

    // Raccolta delle variabili del config.json e aggiunta delle funzioni
    const fetchConfig = async () => {

        try {
            const res = await fetch('/config.json');
            const data = await res.json();

            const version = data.isDevelopment ? packageVersion : await fetchHostAppVersion();

            const sessionKey = getSessionKey(data.hasSessionKey, data.appKey);

            const newData = {
                ...data,
                version,
                openIndexedDB,
                getDataIndexedDB,
                setDataIndexedDB,
                generateUniqueId,
                setDataWithAutoId,
                setCurrentDate
            }

            if (data.hasSessionKey) {
                newData.sessionKey = sessionKey;
            }

            setConfig(newData);
        } catch (err) {
            console.error(err);

            setErrorShow(true);
        }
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