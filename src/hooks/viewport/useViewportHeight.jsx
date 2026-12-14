import { useEffect, useState } from "react";

// Altezza del viewport visibile: il visual viewport se il browser lo espone, altrimenti la finestra.
const readHeight = () => (window.visualViewport ? window.visualViewport.height : window.innerHeight);

// Aggiorna la variabile CSS --vh con l'1% dell'altezza misurata.
const applyVh = (height) => {
    document.documentElement.style.setProperty('--vh', `${height * 0.01}px`);
};

const useViewportHeight = (options = { getValues: false }) => {

    const { getValues } = options;

    // Inizializzazione lazy: con getValues l'altezza reale è disponibile già al primo render (#351).
    const [viewportHeight, setViewportHeight] = useState(() => (getValues ? readHeight() : 0));

    // Se la host app attiva getValues dopo il mount, l'altezza si rilegge durante il render,
    // senza un render in più causato da un setState dentro l'effect.
    const [valuesEnabled, setValuesEnabled] = useState(getValues);
    if (getValues !== valuesEnabled) {
        setValuesEnabled(getValues);
        if (getValues) setViewportHeight(readHeight());
    }

    useEffect(() => {

        // Imposta subito --vh: il corpo dell'effect tocca solo il DOM, lo state cambia nei listener.
        applyVh(readHeight());

        const setHeight = () => {
            const height = readHeight();

            // Aggiorna sempre la variabile CSS
            applyVh(height);

            // Aggiorna lo stato solo se serve leggere valori JS
            if (getValues) {
                setViewportHeight(height);
            }
        };

        window.addEventListener('resize', setHeight);
        window.addEventListener('orientationchange', setHeight);

        return () => {
            window.removeEventListener('resize', setHeight);
            window.removeEventListener('orientationchange', setHeight);
        };
    }, [getValues]);

    if (getValues) {
        return {
            height: viewportHeight,
            vh: viewportHeight * 0.01
        };
    }

    // Se non servono valori JS, non ritorno nulla
    return null;
};

export { useViewportHeight };
