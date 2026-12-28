import { useCallback, useEffect, useState } from "react";

const MODES = ["never", "timed", "toggle"];
const REVEAL_DURATION = 10_000;

let hasWarnedUnknownMode = false;

/**
 * Password mostrata su richiesta dell'utente (ADR 0018, punto 6).
 *
 * @param {boolean} isEnabled - Login accessibile attivo, con il bottone ammesso dalla pagina: solo allora la chiave viene letta.
 * @param {unknown} configuredMode - Valore di `passwordReveal` nel config.
 */
export const usePasswordReveal = (isEnabled, configuredMode = "never") => {
    const [isShown, setIsShown] = useState(false);
    const hide = useCallback(() => setIsShown(false), []);

    // Un errore nel config porta al caso più sicuro.
    const isUnknownMode = isEnabled && !MODES.includes(configuredMode);
    const mode = isEnabled && !isUnknownMode ? configuredMode : "never";

    useEffect(() => {
        if (!isUnknownMode || hasWarnedUnknownMode) return;

        hasWarnedUnknownMode = true;
        console.warn(`thecore-auth: passwordReveal must be "never", "timed" or "toggle", ${JSON.stringify(configuredMode)} is treated as "never"`);
    }, [isUnknownMode, configuredMode]);

    useEffect(() => {
        if (!isShown) return;

        // In standby il timer può restare sospeso: la password non deve riapparire al risveglio.
        const hideInBackground = () => {
            if (document.visibilityState === "hidden") hide();
        };
        const timer = mode === "timed" ? setTimeout(hide, REVEAL_DURATION) : undefined;
        document.addEventListener("visibilitychange", hideInBackground);

        return () => {
            clearTimeout(timer);
            document.removeEventListener("visibilitychange", hideInBackground);
            // Un nuovo config (device config) arrivato a password mostrata la nasconde.
            hide();
        };
    }, [isShown, mode, hide]);

    const isAvailable = mode !== "never";

    return {
        isAvailable,
        isShown: isAvailable && isShown,
        toggle: () => setIsShown(curr => !curr),
        hide,
    };
};
