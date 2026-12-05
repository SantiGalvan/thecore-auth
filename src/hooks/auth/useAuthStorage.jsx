import { useCallback } from "react";
import { useStorage } from "../storage/useStorage";

const useAuthStorage = () => {
    const [token, setToken, removeToken] = useStorage(null, 'accessToken');
    const [user, setUser, removeUser] = useStorage(null, 'user');

    // Stable across renders like the setters it wraps (#116).
    const storageLogout = useCallback(() => {
        removeToken();
        removeUser();
    }, [removeToken, removeUser]);

    return { token, user, setToken, setUser, storageLogout };
}

export { useAuthStorage };
