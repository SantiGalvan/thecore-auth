import { createContext, useContext, useEffect, useRef, useState } from "react";
import jwt_decode from 'jwt-decode';
import { useNavigate } from "react-router-dom";
import { useConfig } from "../config/ConfigContext.jsx";
import { useLoading } from "../loading/LoadingContext.jsx";
import { useAlert } from "../alert/AlertContext.jsx";
import { fetchAxiosConfig } from "../../api/axiosInstance.js";
import { useAuthStorage } from "../../hooks/auth/useAuthStorage.jsx";

const AuthContext = createContext();

// Alerts for a session that ended and for a corrupt or exp-less token (#105).
const SESSION_EXPIRED_MESSAGE = 'Sessione scaduta';
const INVALID_TOKEN_MESSAGE = 'Token non valido';

const AuthProvider = ({ children, getAxiosErrorMessage, getSessionExpiredMessage }) => {

    const { heartbeatEndpoint, firstPrivatePath, infiniteSession, timeDeducted, authenticatedEndpoint, autoLogin, autoLoginCredentialFallback, setCurrentDate, isDebug, backendToken, useCustomLoginTimeout, stopLoaderOnFinish, customLoginTimeout, tokenLog, timerInfiniteSession, renewTokenFromResponse } = useConfig();
    const { setIsLoading, showLoadingFor } = useLoading();
    const { setShowAlert, activeAlert } = useAlert();
    const { token, user, setToken, setUser, storageLogout } = useAuthStorage();

    const navigate = useNavigate();

    const [isAuthenticated, setIsAuthenticated] = useState(null);
    const [timeoutToken, setTimeoutToken] = useState();
    // Il listener 'load' viene registrato una sola volta (deps []) e non si
    // riaggancia mai: legge il token da questo ref, sempre aggiornato, invece
    // che dalla variabile `token` chiusa nella closure del primo render.
    const tokenRef = useRef(token);
    const [isLoggingIn, setIsLoggingIn] = useState(false);
    const [autoLoginError, setAutoLoginError] = useState(null);
    // True while an autologin request started by the effect below is pending (#96).
    // A ref, not isLoggingIn: it must not add a render or change what the context exposes.
    const autoLoginPendingRef = useRef(false);

    // After autologin the accessToken slot holds the backend token: the axios interceptor
    // sends it with every request. It is not a JWT and never expires, so the session token
    // checks must not run on it (#97).
    const isBackendToken = (credential) => Boolean(autoLogin && backendToken && credential === backendToken);

    // A page reload after autologin: the stored backend token and user restore the session,
    // so autologin does not run again and the user stays on the reloaded page (#97).
    const hasBackendSession = isBackendToken(token) && user != null;

    // Credential login fallback (#213): with autologin on, a failed autologin leaves the login form.
    const hasCredentialFallback = Boolean(autoLogin && autoLoginCredentialFallback);

    // True once a user of a credential login fallback logs in through the form, or reloads with a
    // stored session token, until the next autologin retry. While true the session behaves as with
    // autologin off: autologin does not run on its own, not even after the session ends.
    const [isCredentialLogin, setIsCredentialLogin] = useState(() => Boolean(hasCredentialFallback && token && !isBackendToken(token)));

    // Axios error texts from code: instances read the latest prop through this
    // ref at alert time, so a language change shows up in the next alert even
    // on an instance created before it.
    const getAxiosErrorMessageRef = useRef(getAxiosErrorMessage);
    getAxiosErrorMessageRef.current = getAxiosErrorMessage;
    const getErrorMessage = (status, error) => getAxiosErrorMessageRef.current?.(status, error);

    // Session expired alert text from code: read through a ref at alert time,
    // like getAxiosErrorMessage. undefined keeps the default text; any other
    // falsy value (null, '') shows no alert (the caller logs out either way).
    const getSessionExpiredMessageRef = useRef(getSessionExpiredMessage);
    getSessionExpiredMessageRef.current = getSessionExpiredMessage;
    const showSessionExpiredAlert = () => {
        const message = getSessionExpiredMessageRef.current?.();
        if (message === undefined) activeAlert('danger', SESSION_EXPIRED_MESSAGE);
        else if (message) activeAlert('danger', message);
    };

    // The session token in localStorage, or null when there is none or it is unreadable.
    const readStoredToken = () => {
        try {
            return JSON.parse(localStorage.getItem('accessToken'));
        } catch {
            return null;
        }
    };

    // Response token renewal (ADR 0005): adopts the session token a successful
    // response carries through the same setter login() uses, so state,
    // localStorage and the expiring-session timer follow it. Reads the stored
    // token at response time, not the one captured when the instance was made.
    const renewSessionToken = (newToken) => {

        const currentToken = readStoredToken();

        // No session yet (login() response) or already logged out.
        if (!currentToken) return;

        // Autologin: the backend token never expires and is never replaced.
        if (autoLogin || (backendToken && currentToken === backendToken)) return;

        if (newToken === currentToken) return;

        // A header must never log the user out: tokens without a future exp are ignored.
        try {
            const { exp } = jwt_decode(newToken);
            if (!exp) throw new Error('Token senza data di scadenza');
            if (exp <= Math.floor(Date.now() / 1000)) throw new Error('Token già scaduto');
        } catch (error) {
            if (tokenLog) console.warn('[Auth]: Token ricevuto nella risposta ignorato:', error.message);
            return;
        }

        if (tokenLog) console.log('[Auth]: Token rinnovato dalla risposta');
        setToken(newToken);
    }

    // Internal: `isStale` (#269) is passed only by fetchHeartbeat; the public
    // createAxiosInstances keeps its signature.
    const makeAxiosInstance = async (onUnauthorized = logout, onNotFound, onGenericError, isStale) => {

        const options = { getErrorMessage };
        if (renewTokenFromResponse) options.onTokenRenewed = renewSessionToken;
        if (isStale) options.isStale = isStale;

        const axios = await fetchAxiosConfig(activeAlert, onUnauthorized, onNotFound, onGenericError, options);

        return axios;
    }

    const createAxiosInstances = (onUnauthorized, onNotFound, onGenericError) =>
        makeAxiosInstance(onUnauthorized, onNotFound, onGenericError);

    const login = async (e = null, formData) => {

        if (e) {
            e.preventDefault();
        }

        setIsLoggingIn(true);

        try {

            if (!useCustomLoginTimeout) {

                setIsLoading(true);

            } else {

                showLoadingFor(customLoginTimeout);
            }


            setShowAlert(false);

            const axiosInstance = await createAxiosInstances();

            const res = await axiosInstance.post(authenticatedEndpoint, {
                auth: formData
            });


            const dataToken = res.headers.token;
            const user = res.data;

            if (dataToken) {

                setUser(user);
                setToken(dataToken);
                setIsAuthenticated(true);
                if (hasCredentialFallback) setIsCredentialLogin(true);
                navigate(`${firstPrivatePath}${user.id}`);

                return true;

            }

            return false;

        } catch (err) {

            console.error(err);
            setIsLoading(false);
            return false;

        } finally {

            setIsLoggingIn(false);
            // Chiudo il Loading
            if (!useCustomLoginTimeout && stopLoaderOnFinish) setIsLoading(false);

        }

    }

    const logout = () => {

        storageLogout();
        setIsAuthenticated(false);

    }

    const fetchHeartbeat = async () => {

        // The session the request is sent for. A response that arrives after a
        // logout, or after another login, belongs to an ended session: it must
        // neither restore it nor end the current one (#265).
        let requestToken = readStoredToken();
        const isSameSession = () => {
            const storedToken = readStoredToken();
            return !!storedToken && storedToken === requestToken;
        };

        try {

            // The interceptors skip their side effects (alert, 401 logout, response
            // token renewal) for a response of an ended session (#269).
            const axiosInstance = await makeAxiosInstance(undefined, undefined, undefined, () => !isSameSession());

            // The request interceptor reads the stored token when it sends:
            // a login that landed while the config loaded is the session asked for.
            requestToken = readStoredToken();

            const res = await axiosInstance.get(`${heartbeatEndpoint}`);

            if (!isSameSession()) return;

            const newToken = res.headers.token;

            // A renewal without a session token cannot keep the session alive:
            // storing it would leave "undefined" in storage and stop the heartbeat.
            if (!newToken) {
                logout();
                showSessionExpiredAlert();
                return;
            }

            setToken(newToken);

            if (isDebug) console.log('[Auth]: Nuovo token: ', newToken, 'Data:', setCurrentDate());

        } catch (err) {
            console.error(err);

            if (!isSameSession()) return;

            // Se c'è un errore faccio il logout
            logout();

        }
    }

    // Returns the milliseconds the session token has left, or undefined when it is
    // missing, expired or invalid (logging the user out with an alert if there is one).
    // Internal: getTokenExpiry exposes the time to renewal, the expiring-session
    // timer uses the remaining lifetime itself.
    const checkRemainingLifetime = (tokenToCheck) => {
        const checkToken = tokenToCheck || token;

        if (!checkToken || isBackendToken(checkToken)) return;

        try {
            const decoded = jwt_decode(checkToken);
            // Se il token non ha exp, consideralo non valido
            if (!decoded.exp) {
                if (tokenLog) console.warn('[Auth]: Token senza data di scadenza, eseguo logout.');
                logout();
                activeAlert('danger', INVALID_TOKEN_MESSAGE);
                return;
            }

            const currentTime = Math.floor(Date.now() / 1000);
            const totalTime = (decoded.exp - currentTime) * 1000;

            // Se il token è già scaduto
            if (totalTime <= 0) {
                if (tokenLog) console.warn('[Auth]: Token scaduto, eseguo logout.');
                logout();
                showSessionExpiredAlert();
                return;
            }

            // Imposta i timer per la sessione
            setTimeoutToken(toRenewalDelay(totalTime));

            // Log leggibile con minuti e secondi
            if (tokenLog) {
                const totalSeconds = Math.floor(totalTime / 1000);
                const minutes = Math.floor(totalSeconds / 60);
                const seconds = totalSeconds % 60;

                console.log(`[Auth]: Token valido per ancora: ${minutes} minuti e ${seconds} secondi`);
                console.log('[Auth]: Token:', token);
            }

            return totalTime;

        } catch (error) {
            if (tokenLog) console.error('[Auth]: Errore nella decodifica del token:', error);
            logout();
            activeAlert('danger', INVALID_TOKEN_MESSAGE);
        }
    };

    // Time to renewal: the remaining lifetime minus the renewal lead time.
    const toRenewalDelay = (remainingLifetime) => remainingLifetime && remainingLifetime - timeDeducted;

    const getTokenExpiry = (tokenToCheck) => toRenewalDelay(checkRemainingLifetime(tokenToCheck));

    const checkTokenValidity = (token) => {
        if (!token) return false;
        if (isBackendToken(token)) return true;

        try {
            const decoded = jwt_decode(token);
            const currentTime = Math.floor(Date.now() / 1000);

            if (!decoded.exp || decoded.exp <= currentTime) {
                console.warn('[Auth]: Token scaduto o non valido');
                return false;
            }

            return true; // Token valido
        } catch (error) {
            console.error('[Auth]: Token non valido o corrotto', error);
            return false;
        }
    };

    const fetchUser = async (token) => {
        try {

            const axiosInstance = await createAxiosInstances();

            const res = await axiosInstance.get(heartbeatEndpoint, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const user = res.data;

            if (user) {
                setUser(user);
                setToken(token);
                setIsAuthenticated(true);
                navigate(`${firstPrivatePath}${user.id}`);
            } else {
                setAutoLoginError(new Error('Risposta del server non valida.'));
            }

        } catch (err) {
            console.error(err);
            setAutoLoginError(err);
        }
    }

    // Autologin retry (#212): clearing the autologin error (and, with a credential login fallback,
    // the credential login, #213) lets the autologin effect below run again, so the login page
    // shows the loader until it ends. Does nothing with autologin off, while an autologin
    // request is pending, or while the user is authenticated (a credential login stays one).
    const retryAutoLogin = () => {
        if (!autoLogin || autoLoginPendingRef.current || isAuthenticated) return;

        setAutoLoginError(null);
        setIsCredentialLogin(false);
    }

    const handleLoad = () => {

        // Legge il token corrente dal ref, non dalla closure del render in
        // cui il listener è stato registrato (vedi tokenRef sopra).
        const currentToken = tokenRef.current;

        // Controllo che il token sia valido
        if (checkTokenValidity(currentToken)) {
            if (tokenLog) console.log('[Auth]: Ricarico pagina → controllo scadenza token');

            // Aggiorna gli state dei timer e heartbeat
            getTokenExpiry(currentToken);
        } else {
            // Token scaduto o non valido → logout
            if (tokenLog) console.warn('[Auth]: Token non valido al reload, eseguo logout');
            logout();
        }
    };

    // Mantiene tokenRef sincronizzato con il token corrente ad ogni render.
    useEffect(() => {
        tokenRef.current = token;
    }, [token]);

    // useEffect per il controllo del Token
    useEffect(() => {

        const isStoredSessionValid = isBackendToken(token) ? hasBackendSession : checkTokenValidity(token);

        if (!isStoredSessionValid) {
            logout();
            return;
        }

        setIsAuthenticated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Effettua automaticamente il login con il backendToken se l'utente non è autenticato. Evita richieste duplicate controllando che non sia già in corso un login manuale.
    useEffect(() => {
        // Also skips while an autologin request is pending: the mount-time token
        // check turning isAuthenticated from null to false must not send another.
        if (autoLoginPendingRef.current) return;

        // On the first check (isAuthenticated still null) a stored backend session needs no
        // autologin; later, a host app setting isAuthenticated to false still triggers one (#97).
        const restoresBackendSession = isAuthenticated === null && hasBackendSession;

        if (autoLogin && !isAuthenticated && !isLoggingIn && !autoLoginError && !restoresBackendSession && !isCredentialLogin) {
            if (tokenLog) console.log('[Auth]: Tentativo di autologin con backendToken');
            autoLoginPendingRef.current = true;
            fetchUser(backendToken).finally(() => {
                autoLoginPendingRef.current = false;
            });
        }
    }, [autoLogin, isAuthenticated, isLoggingIn, autoLoginError, isCredentialLogin]);

    // Esegue il controllo del token e aggiorna i timer al reload della pagina.
    useEffect(() => {

        // Se la pagina è già caricata, esegui subito
        if (document.readyState === 'complete') {
            handleLoad();
        } else {
            window.addEventListener('load', handleLoad);
            return () => window.removeEventListener('load', handleLoad);
        }

    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // UseEffect per la sessione infinita e la sessione con scadenza del Token
    useEffect(() => {

        // The backend token never expires: only its session skips the timers. A session token
        // keeps them even when autologin is configured (#99).
        if (isBackendToken(token)) return;

        // Arm the expiring-session timer with the lifetime computed now, not with
        // state that only updates on the next render (#104).
        const remainingLifetime = checkRemainingLifetime(token);
        const timer = toRenewalDelay(remainingLifetime);

        const intervalTime = timerInfiniteSession || timer;
        if (tokenLog) console.log('[Auth]: intervallo per il prossimo token:', intervalTime);

        // Sessione infinita
        let timerToken;
        if (infiniteSession && token && timer) {

            if (tokenLog) console.log('[Auth]: Entrato dentro il timer della sessione infinita');

            timerToken = setInterval(() => {

                fetchHeartbeat();

            }, intervalTime);
        }

        // Sessione con scadenza del singolo Token
        let expirySession;
        if (!infiniteSession && remainingLifetime) {

            if (tokenLog) console.log('[Auth]: Entrato dentro il timer della sessione con scadenza del token');

            expirySession = setTimeout(() => {

                logout();

                // Alert
                showSessionExpiredAlert();

            }, remainingLifetime);
        }

        return () => {
            if (timerToken) {
                clearInterval(timerToken);
            }

            if (expirySession) {
                clearTimeout(expirySession);
            }
        }

    }, [token, timeoutToken]);

    const value = {
        isAuthenticated,
        setIsAuthenticated,
        autoLoginError,
        retryAutoLogin,
        isCredentialLogin,
        login,
        logout,
        createAxiosInstances,
        fetchHeartbeat,
        getTokenExpiry,
        checkTokenValidity,
        fetchUser,
        handleLoad
    }

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}

const useAuth = () => {
    const value = useContext(AuthContext);
    if (value === undefined) throw new Error('Non sei dentro al Auth Provider');

    return value;
}

export { AuthProvider, useAuth }