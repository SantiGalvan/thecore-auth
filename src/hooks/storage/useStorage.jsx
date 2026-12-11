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

    // remove() torna all'ultimo initialValue senza dipenderne: altrimenti un initialValue
    // object/array inline darebbe a remove una nuova identità a ogni render.
    const initialValueRef = useRef(initialValue);
    useLayoutEffect(() => {
        initialValueRef.current = initialValue;
    });

    // ✅ Aggiorna stato + localStorage
    // Stabile tra i render come il setter di useState (#116): cambia solo con itemKey.
    const changeState = useCallback((value) => {
        setState((prev) => {

            const newValue = typeof value === "function" ? value(prev) : value;

            const serialized = JSON.stringify(newValue);

            // Una scrittura fallita (storage bloccato, quota superata) non deve rompere il render:
            // il nuovo valore resta nello state, si perde solo la persistenza.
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
