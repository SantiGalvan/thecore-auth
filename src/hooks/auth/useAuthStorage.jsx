import { useSyncExternalStore } from "react";
import { sessionStore } from "../../contexts/auth/sessionStore.js";

// Una vista React della stored session (#440): ogni chiamata legge lo stesso session store, quindi
// login, rinnovo, logout e 401 arrivano a tutti i componenti montati. I setter sono le funzioni
// del module, stabili tra i render come il setter di useState (#116).
const useAuthStorage = () => {
    const token = useSyncExternalStore(sessionStore.subscribe, sessionStore.getToken);
    const user = useSyncExternalStore(sessionStore.subscribe, sessionStore.getUser);

    return {
        token,
        user,
        setToken: sessionStore.setToken,
        setUser: sessionStore.setUser,
        storageLogout: sessionStore.clear,
    };
}

export { useAuthStorage };
