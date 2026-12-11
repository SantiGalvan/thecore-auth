import { useCallback } from "react";
import { useStorage } from "../storage/useStorage";

const useAuthStorage = () => {
    const [token, setToken, removeToken] = useStorage(null, 'accessToken');
    const [user, setUser, removeUser] = useStorage(null, 'user');

    // Stabile tra i render come i setter che incapsula (#116).
    const storageLogout = useCallback(() => {
        removeToken();
        removeUser();
    }, [removeToken, removeUser]);

    return { token, user, setToken, setUser, storageLogout };
}

export { useAuthStorage };
