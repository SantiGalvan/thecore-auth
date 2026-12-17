// Caricamento on demand della libreria dei toast e del rilevamento del dispositivo che decide se un alert
// diventa toast (ADR 0013): sileo e ua-parser-js restano fuori dal chunk iniziale e si scaricano solo quando
// servono. Modulo interno: non è esportato dall'entry del pacchetto.

import { detectDevice } from "../device/detectDevice.js";

// Un caricamento condiviso dai chiamanti concorrenti; uno fallito non resta in cache, così la chiamata
// successiva riprova.
const loadOnce = (load) => {
    let inFlight = null;
    return () => {
        if (!inFlight) {
            inFlight = load().catch((error) => {
                inFlight = null;
                throw error;
            });
        }
        return inFlight;
    };
};

let loaded = null;
const listeners = new Set();

// Restituisce la libreria caricata e avvisa chi aspetta di montare il viewport dei toast.
const loadToastLibrary = loadOnce(() => import("sileo").then((library) => {
    loaded = library;
    listeners.forEach((listener) => listener());
    return library;
}));

// La libreria se è già caricata, altrimenti null: snapshot per useSyncExternalStore.
const getLoadedToastLibrary = () => loaded;

// Avvisa il listener quando la libreria finisce di caricarsi; restituisce la funzione che lo rimuove.
const subscribeToastLibrary = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

// Il tipo di dispositivo per decidere tra toast e banner.
const loadDeviceType = loadOnce(() => import("ua-parser-js").then(({ UAParser }) => detectDevice(UAParser).type));

export { loadToastLibrary, getLoadedToastLibrary, subscribeToastLibrary, loadDeviceType };
