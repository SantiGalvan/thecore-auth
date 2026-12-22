import { useEffect, useMemo, useRef, useState } from "react";
import { ConfigContext } from "./useConfig.js";
import { version as packageVersion } from '../../../package.json';
import ErrorPage from "../../pages/error/ErrorPage";
import { useUserActivity } from "../../hooks/visibility/useUserActivity";
import { overlayDeviceConfig } from "./effectiveConfig.js";

// Dove viene salvato il device config sul dispositivo (#36, ADR 0006).
const DEVICE_CONFIG_DB = "thecore-auth-device-config";
const DEVICE_CONFIG_STORE = "deviceConfig";
// L'unico record dello store: il device config attualmente in uso.
const DEVICE_CONFIG_ID = "current";

// showHeaderButton serve solo all'Header di MyTrack, un product component (ADR 0016): la chiave è deprecata e
// lascia thecore-auth alla 1.0.0. Un solo warning per caricamento pagina, anche con più caricamenti del config (#457).
const SHOW_HEADER_BUTTON_DEPRECATION_MESSAGE = "[Config]: la chiave showHeaderButton di config.json è deprecata: gestiscila nella host app. Verrà rimossa da thecore-auth nella 1.0.0.";
let hasWarnedShowHeaderButtonDeprecation = false;

const ConfigProvider = ({ children }) => {

    const activity = useUserActivity();

    const [config, setConfig] = useState({}); // State delle variabili del config e delle funzioni del db
    const [errorShow, setErrorShow] = useState(false);

    const fetchedRef = useRef(false);
    const bundledRef = useRef(null); // Il config.json del bundle (null se manca), tenuto per ricostruire il config effettivo
    const hostVersionRef = useRef(null); // La versione della host app, letta da /package.json una volta per mount
    const deviceQueueRef = useRef(Promise.resolve()); // Salvataggi e cancellazioni del device config, eseguiti uno dopo l'altro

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
    "stopLoaderOnFinish": ""
}`

    // Restituisce la session key univoca del tab, con il prefisso della app key se presente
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

    // Apre dbName alla versione indicata (quella corrente se undefined) e si assicura che storeName esista.
    // Uno store si può creare solo durante un version upgrade, quindi uno store mancante riapre il
    // database alla versione successiva (#91).
    const openDatabaseWithStore = (dbName, storeName, version) => {
        return new Promise((resolve, reject) => {

            const request = indexedDB.open(dbName, version);
            let blocked = false;

            request.onupgradeneeded = e => {
                // Un upgrade avviene solo alla creazione o quando lo store mancava alla versione precedente.
                e.target.result.createObjectStore(storeName, { keyPath: "id" });
            }

            // Un'altra connessione (un'altra tab, useIndexedDB, una host app) non si è chiusa al versionchange:
            // reject invece di aspettarla per sempre.
            request.onblocked = () => {
                blocked = true;
                reject(new DOMException(`Cannot add the store "${storeName}" to "${dbName}": another connection to it is still open`, "BlockedError"));
            }

            request.onsuccess = e => {
                const db = e.target.result;

                // L'upgrade è andato a buon fine dopo il reject della chiamata come blocked: nessuno tiene questa connessione.
                if (blocked) {
                    db.close();
                    return;
                }

                // Chiude questa connessione quando un'altra chiamata fa l'upgrade del database, così non blocca quell'upgrade.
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
                // Una chiamata concorrente ha portato prima il database oltre questa versione: riparte dalla sua versione corrente.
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

            // La connessione si chiude quando la transaction termina (#91).
            db.close();

            request.onsuccess = () => resolve(request.result);

            // Eseguito solo quando un browser reale fa abort della transaction (es. QuotaExceededError, storage eviction):
            // jsdom + fake-indexeddb non possono far fallire una richiesta inviata senza fare il mock di IndexedDB.
            /* v8 ignore next -- @preserve */
            request.onerror = e => reject(e.target.error);

        });
    }

    // Modifica dati
    const setDataIndexedDB = async (dbName, storeName, data) => {

        const db = await openIndexedDB(dbName, storeName);

        return new Promise((resolve, reject) => {
            const request = db.transaction(storeName, "readwrite").objectStore(storeName).put(data);

            // La connessione si chiude quando la transaction termina (#91).
            db.close();

            request.onsuccess = () => resolve(request.result);

            // Eseguito solo quando un browser reale fa abort della transaction (es. QuotaExceededError, storage eviction):
            // jsdom + fake-indexeddb non possono far fallire una richiesta inviata senza fare il mock di IndexedDB.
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

    // Scrive un record, generando il suo id se manca
    const setDataWithAutoId = async (dbName, storeName, data) => {

        // 0 è una chiave IndexedDB valida: va mantenuta, come fa setWithAutoId di useIndexedDB (#94)
        if (!data.id && data.id !== 0) data.id = await generateUniqueId(dbName, storeName);

        // Risolve con la chiave sotto cui è stato salvato il record, così i chiamanti non devono rileggerla da data (#94).
        return setDataIndexedDB(dbName, storeName, data);
    }

    // Legge la versione della host app dal suo /package.json. Un fetch fallito, una risposta non 2xx o un body
    // che non è un oggetto JSON non blocca la host app: la versione resta undefined e un warning spiega il motivo (#93).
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

    // Legge il device config salvato; null se non ce n'è nessuno. Apre il database senza crearlo,
    // così una host app che non salva mai un device config non si ritrova alcun database. Senza IndexedDB
    // non può essere stato salvato nulla, quindi non c'è nemmeno un device config.
    const readDeviceConfig = () => new Promise((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
            resolve(null);
            return;
        }

        const request = indexedDB.open(DEVICE_CONFIG_DB);

        // Il database non esiste ancora: ne annulla la creazione.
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

            // Eseguito solo quando un browser reale fa abort della transaction: vedi getDataIndexedDB.
            /* v8 ignore next -- @preserve */
            get.onerror = ev => reject(ev.target.error);
        }

        request.onerror = e => {
            // La creazione annullata da onupgradeneeded: non è mai stato salvato nulla. Qualsiasi altro errore
            // arriva solo da un browser reale che non riesce ad aprire un database esistente (es. UnknownError
            // su un profilo corrotto): fake-indexeddb non può produrlo senza fare il mock di IndexedDB.
            /* v8 ignore else -- @preserve */
            if (e.target.error.name === "AbortError") {
                e.preventDefault();
                resolve(null);
            } else {
                reject(e.target.error);
            }
        }
    });

    // Rimuove il device config salvato.
    const deleteDeviceConfig = async () => {
        const db = await openIndexedDB(DEVICE_CONFIG_DB, DEVICE_CONFIG_STORE);

        return new Promise((resolve, reject) => {
            const request = db.transaction(DEVICE_CONFIG_STORE, "readwrite").objectStore(DEVICE_CONFIG_STORE).delete(DEVICE_CONFIG_ID);

            // La connessione si chiude quando la transaction termina (#91).
            db.close();

            request.onsuccess = () => resolve();

            // Eseguito solo quando un browser reale fa abort della transaction: vedi getDataIndexedDB.
            /* v8 ignore next -- @preserve */
            request.onerror = e => reject(e.target.error);
        });
    }

    // Costruisce il config effettivo con la regola di overlay di effectiveConfig.js (ADR 0006) e vi aggiunge
    // i valori che ConfigProvider calcola o inietta. Senza nessuno dei due config viene mostrata la pagina
    // di errore di configurazione.
    const applyConfig = async (bundled, device) => {
        const data = overlayDeviceConfig(bundled, device);

        if (!data) {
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

        if (!data.isDevelopment) hostVersionRef.current ??= fetchHostAppVersion();
        const version = data.isDevelopment ? packageVersion : await hostVersionRef.current;

        const newData = { ...data, version, ...injected };

        if (data.hasSessionKey) {
            newData.sessionKey = getSessionKey(data.appKey);
        }

        setConfig(newData);
    }

    // Esegue le modifiche al device config una dopo l'altra, così si applicano nell'ordine in cui la host app le chiama.
    const enqueueDeviceChange = (change) => {
        const run = deviceQueueRef.current.then(change);
        deviceQueueRef.current = run.catch(() => {});
        return run;
    }

    // Trasforma un file scelto, una stringa JSON o un oggetto in un device config, rifiutando tutto ciò che non è un oggetto JSON.
    const parseDeviceConfig = async (input) => {
        const parsed = input instanceof Blob
            ? JSON.parse(await input.text())
            : typeof input === "string" ? JSON.parse(input) : input;

        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            throw new TypeError("The device config must be a JSON object");
        }

        return parsed;
    }

    // Salva un device config su questo dispositivo e lo applica subito, senza reload. Fa reject, senza
    // salvare nulla, quando l'input non è un oggetto JSON.
    const saveDeviceConfig = (input) => enqueueDeviceChange(async () => {
        const device = await parseDeviceConfig(input);

        await setDataIndexedDB(DEVICE_CONFIG_DB, DEVICE_CONFIG_STORE, { id: DEVICE_CONFIG_ID, config: device });

        await applyConfig(bundledRef.current, device);
    });

    // Rimuove il device config da questo dispositivo e torna subito al bundled config.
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

        // Un device config illeggibile non blocca la host app: si applica solo il bundled config.
        if (deviceResult.status === "rejected") {
            console.warn("Could not read the device config: the bundled config.json applies alone.", deviceResult.reason);
        }

        const device = deviceResult.status === "fulfilled" ? deviceResult.value : null;

        if (bundledResult.status === "rejected") {
            // Un device config basta da solo; la pagina di errore appare solo quando mancano entrambi.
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
    // Voluto: il config si carica una volta sola al mount, già protetto da fetchedRef (#416).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Deprecazione di showHeaderButton (#457): il warning segue il config effettivo, quindi copre sia il
    // bundled config sia un device config salvato dopo.
    const hasShowHeaderButton = Object.hasOwn(config, "showHeaderButton");
    useEffect(() => {
        if (!hasShowHeaderButton || hasWarnedShowHeaderButtonDeprecation) return;

        hasWarnedShowHeaderButtonDeprecation = true;
        console.warn(SHOW_HEADER_BUTTON_DEPRECATION_MESSAGE);
    }, [hasShowHeaderButton]);

    // activity viene unito al momento del render, non salvato in config: cambia dopo il caricamento di config.json (#90).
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

export { ConfigProvider }
