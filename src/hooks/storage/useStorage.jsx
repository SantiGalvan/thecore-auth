import { useState } from "react";

const useStorage = (initialValue, itemKey) => {

    // ✅ Stato iniziale preso dal localStorage
    const [state, setState] = useState(() => {
        try {
            const storedValue = localStorage.getItem(itemKey);

            if (storedValue === null) {
                localStorage.setItem(itemKey, JSON.stringify(initialValue));
                return initialValue;
            }

            return JSON.parse(storedValue);

        } catch (error) {
            console.error("Errore nel recupero dal localStorage:", error);
            return initialValue;
        }
    });

    // ✅ Aggiorna stato + localStorage
    const changeState = (value) => {
        setState((prev) => {

            const newValue = typeof value === "function" ? value(prev) : value;

            const serialized = JSON.stringify(newValue);

            // A failed write (storage blocked, quota exceeded) must not break the render:
            // the new value stays in state, only persistence is lost.
            try {
                localStorage.setItem(itemKey, serialized);
            } catch (error) {
                console.error("Errore nel salvataggio nel localStorage:", error);
            }

            return newValue;
        });
    };

    // ✅ Remove avanzato
    // remove()        → cancella solo itemKey
    // remove(true)    → cancella TUTTO localStorage
    const remove = (clearAll = false) => {

        try {
            if (clearAll) {
                localStorage.clear(); // ⚠️ cancella tutto
            } else {
                localStorage.removeItem(itemKey); // ✅ cancella solo questa chiave
            }
        } catch (error) {
            console.error("Errore nella rimozione dal localStorage:", error);
        }

        // Reset dello stato
        setState(initialValue);
    };

    return [state, changeState, remove];
};

export { useStorage };
