// Caricamento on demand della libreria dei toast (ADR 0013): sileo arriva in un chunk suo, scaricato
// solo quando serve un toast. Modulo interno: non è esportato dall'entry del pacchetto.

let loaded = null;
let inFlight = null;
const listeners = new Set();

// Restituisce la libreria caricata. I chiamanti concorrenti condividono lo stesso caricamento; uno
// fallito non resta in cache, così la chiamata successiva riprova.
const loadToastLibrary = () => {
    if (!inFlight) {
        inFlight = import("sileo").then(
            (library) => {
                loaded = library;
                listeners.forEach((listener) => listener());
                return library;
            },
            (error) => {
                inFlight = null;
                throw error;
            },
        );
    }
    return inFlight;
};

// La libreria se è già caricata, altrimenti null: snapshot per useSyncExternalStore.
const getLoadedToastLibrary = () => loaded;

// Avvisa il listener quando la libreria finisce di caricarsi; restituisce la funzione che lo rimuove.
const subscribeToastLibrary = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export { loadToastLibrary, getLoadedToastLibrary, subscribeToastLibrary };
