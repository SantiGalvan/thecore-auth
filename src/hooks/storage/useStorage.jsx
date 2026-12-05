import { useCallback, useLayoutEffect, useRef, useState } from "react";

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

    // remove() resets to the latest initialValue without depending on it: an inline
    // object/array initialValue would otherwise give remove a new identity on every render.
    const initialValueRef = useRef(initialValue);
    useLayoutEffect(() => {
        initialValueRef.current = initialValue;
    });

    // ✅ Aggiorna stato + localStorage
    // Stable across renders like useState's setter (#116): it changes only with itemKey.
    const changeState = useCallback((value) => {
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
    }, [itemKey]);

    // ✅ Remove avanzato
    // remove()        → cancella solo itemKey
    // remove(true)    → cancella TUTTO localStorage
    const remove = useCallback((clearAll = false) => {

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
        setState(initialValueRef.current);
    }, [itemKey]);

    return [state, changeState, remove];
};

export { useStorage };
