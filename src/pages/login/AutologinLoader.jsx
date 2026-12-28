import { useLayoutEffect } from "react";
import Loading from "../../components/loading/Loading";
import { AutologinRunningContext, useSetAutologinRunning } from "../../contexts/loading/useAutologinRunning.js";
import { useLogoLoader } from "../../contexts/loading/useLogoLoader.js";

// Interno: ciò che la pagina di login mostra mentre gira l'autologin. Con il layout di default il loader con il
// logo lo disegna lui; negli altri casi (altro layout, spinner, componente della host app) lo disegna la pagina.
const AutologinLoader = () => {

    const setIsAutologinRunning = useSetAutologinRunning();
    const hasLogoLoader = useLogoLoader() !== null;
    const isDrawnByLayout = setIsAutologinRunning !== null && hasLogoLoader;

    // Layout effect: il layout aggiorna il loader prima che il browser disegni, senza un frame vuoto.
    useLayoutEffect(() => {
        if (!isDrawnByLayout) return;

        setIsAutologinRunning(true);
        return () => setIsAutologinRunning(false);
    }, [isDrawnByLayout, setIsAutologinRunning]);

    if (isDrawnByLayout) return null;

    return (
        <AutologinRunningContext.Provider value={true}>
            <Loading />
        </AutologinRunningContext.Provider>
    );
}

export default AutologinLoader;
