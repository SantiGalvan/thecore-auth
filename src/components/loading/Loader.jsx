import { useEffect, useState } from "react";
import { useConfig } from "../../contexts/config/useConfig.js";
import { useLoading } from "../../contexts/loading/useLoading.js";
import { useAutologinRunning } from "../../contexts/loading/useAutologinRunning.js";
import LogoLoader from "./LogoLoader";

const Loader = ({ gradients, moreGradients, containerSize, overlayStyle, NewLogoLoader, Logo, spinnerColor, text }) => {

    const { customLoginTimeout } = useConfig();
    const { isLoading } = useLoading();
    const isAutologinRunning = useAutologinRunning();
    const isActive = isLoading || isAutologinRunning;

    const [show, setShow] = useState(isActive);
    const [fade, setFade] = useState(false);

    const baseGradients = [
        "bg-gradient-to-br from-blue-500 via-blue-400 to-blue-200",
        "bg-gradient-to-br from-blue-200 via-blue-400 to-purple-300",
        "bg-gradient-to-br from-blue-400 via-cyan-300 to-blue-200",
        "bg-gradient-to-br from-blue-100 via-purple-200 to-pink-100",
        "bg-gradient-to-br from-blue-400 via-blue-500 to-blue-600",
        "bg-gradient-to-br from-blue-300 via-cyan-400 to-indigo-400",
        "bg-gradient-to-br from-cyan-200 via-blue-300 to-blue-500",
        "bg-gradient-to-br from-indigo-300 via-blue-400 to-purple-400",
    ]
    const defaulGradients = gradients ?? [...baseGradients, ...(moreGradients ?? [])]

    // Sceglie il gradient casuale una volta per mount: i re-render del fade non devono cambiarlo (#124).
    const [selectedGradient] = useState(() => defaulGradients[Math.floor(Math.random() * defaulGradients.length)]);
    const sizeContainer = containerSize || (text ? 'loader-with-text-size' : 'loader-default-size');

    // show e fade seguono isActive già durante il render, non con un setState dentro l'effect:
    // all'avvio del caricamento l'overlay entra subito nella pagina, alla fine parte subito il fade-out.
    if (isActive && !show) setShow(true);
    if (!isActive && fade) setFade(false);

    useEffect(() => {
        if (isActive) {
            // fade-in dopo pochi ms
            const fadeInTimer = setTimeout(() => setFade(true), 10);

            return () => clearTimeout(fadeInTimer);
        } else {
            // fade-out quando isActive diventa false
            const fadeOutTimer = setTimeout(() => setShow(false), 300); // fade-out
            return () => clearTimeout(fadeOutTimer);
        }
    }, [isActive, customLoginTimeout]);

    // Finito il fade-out l'overlay esce dalla pagina, così non la copre più (#84).
    if (!show) return null;

    return (
        <div
            role="status"
            // Durante il fade-out la pagina sotto si vede già: i click arrivano a lei.
            style={isActive ? undefined : { pointerEvents: "none" }}
            className={`${overlayStyle || 'fixed top-0 bottom-0 left-0 right-0 flex items-center justify-center z-999 transition-opacity duration-300'} ${selectedGradient} ${fade ? "opacity-100" : "opacity-0"}${text ? " flex-col gap-6" : ""}`}
        >
            {/* Il componente della host app può avere già un suo testo: qui non se ne aggiunge un altro (#532). */}
            {NewLogoLoader ? <NewLogoLoader /> : (
                <>
                    {!text && <span className="sr-only">Caricamento...</span>}
                    {/* contents: il wrapper non crea un box, così un containerSize in percentuale resta riferito all'overlay. */}
                    <div aria-hidden="true" className="contents">
                        <LogoLoader sizeContainer={sizeContainer} Logo={Logo} spinnerColor={spinnerColor} />
                    </div>
                </>
            )}
            {text && <p className="max-w-[90vw] text-center text-2xl font-semibold text-gray-900 select-none">{text}</p>}
        </div>
    );
}

export default Loader;
