import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const LoadingContext = createContext();

const NO_TIMER = { id: null, deadline: 0 };

const LoadingProvider = ({ children, defaultComponent }) => {

    const [isLoading, setLoadingState] = useState(false);
    const [loadingProps, setLoadingProps] = useState({});
    const [loadingComponent, setLoadingComponent] = useState(defaultComponent);

    // One pending hide timer at most: overlapping showLoadingFor calls keep the overlay
    // until the furthest deadline, so an earlier call never hides a later one early (#136).
    const hideTimer = useRef(NO_TIMER);

    const cancelHideTimer = useCallback(() => {
        clearTimeout(hideTimer.current.id);
        hideTimer.current = NO_TIMER;
    }, []);

    useEffect(() => cancelHideTimer, [cancelHideTimer]);

    // Driving the overlay by hand takes over from any pending showLoadingFor timer. Stable like
    // the useState setter it wraps, so host apps can list it in effect dependencies.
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