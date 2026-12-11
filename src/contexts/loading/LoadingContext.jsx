import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const LoadingContext = createContext();

const NO_TIMER = { id: null, deadline: 0 };

const LoadingProvider = ({ children, defaultComponent }) => {

    const [isLoading, setLoadingState] = useState(false);
    const [loadingProps, setLoadingProps] = useState({});
    const [loadingComponent, setLoadingComponent] = useState(defaultComponent);

    // Al massimo un timer di hide pending: chiamate sovrapposte a showLoadingFor tengono l'overlay
    // fino alla scadenza più lontana, così una chiamata precedente non nasconde mai in anticipo una successiva (#136).
    const hideTimer = useRef(NO_TIMER);

    const cancelHideTimer = useCallback(() => {
        clearTimeout(hideTimer.current.id);
        hideTimer.current = NO_TIMER;
    }, []);

    useEffect(() => cancelHideTimer, [cancelHideTimer]);

    // Gestire l'overlay a mano prende il posto di qualsiasi timer showLoadingFor pending. Stabile come
    // il setter di useState che incapsula, così le host app possono metterlo nelle dipendenze degli effect.
    const setIsLoading = useCallback((value) => {
        cancelHideTimer();
        setLoadingState(value);
    }, [cancelHideTimer]);

    const showLoadingFor = (duration = 2000, props = {}) => {
        setLoadingProps(props);
        setLoadingState(true);

        const deadline = Date.now() + duration;
        if (hideTimer.current !== NO_TIMER && deadline <= hideTimer.current.deadline) return;

        cancelHideTimer();
        hideTimer.current = {
            id: setTimeout(() => {
                hideTimer.current = NO_TIMER;
                setLoadingState(false);
            }, duration),
            deadline,
        };
    };

    const value = { isLoading, setIsLoading, loadingProps, setLoadingProps, loadingComponent, setLoadingComponent, showLoadingFor }

    return (
        <LoadingContext.Provider value={value}>
            {children}
        </LoadingContext.Provider>
    )
}

const useLoading = () => {
    const value = useContext(LoadingContext);

    if (value === undefined) throw new Error('Non puoi settare il loading');

    return value;
}

export { LoadingProvider, useLoading }