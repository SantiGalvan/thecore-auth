import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import jwt_decode from 'jwt-decode';
import { useNavigate } from "react-router-dom";
import { useConfig } from "../config/ConfigContext.jsx";
import { useLoading } from "../loading/LoadingContext.jsx";
import { useAlert } from "../alert/AlertContext.jsx";
import { fetchAxiosConfig } from "../../api/axiosInstance.js";
import { useAuthStorage } from "../../hooks/auth/useAuthStorage.jsx";

const AuthContext = createContext();

// Alert per una sessione terminata e per un token corrotto o senza exp (#105).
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
    // True mentre è pending una richiesta di autologin avviata dall'effect sotto (#96).
    // Un ref, non isLoggingIn: non deve aggiungere un render né cambiare ciò che il context espone.
    const autoLoginPendingRef = useRef(false);

    // Dopo l'autologin lo slot accessToken contiene il backend token: l'interceptor di axios
    // lo invia con ogni richiesta. Non è un JWT e non scade mai, quindi i controlli sul
    // session token non devono girare su di esso (#97).
    const isBackendToken = (credential) => Boolean(autoLogin && backendToken && credential === backendToken);

    // Un reload della pagina dopo l'autologin: backend token e user salvati ripristinano la sessione,
    // così l'autologin non riparte e l'utente resta sulla pagina ricaricata (#97).
    const hasBackendSession = isBackendToken(token) && user != null;

    // Fallback di login con credenziali (#213): con autologin attivo, un autologin fallito lascia il form di login.
    const hasCredentialFallback = Boolean(autoLogin && autoLoginCredentialFallback);

    // True quando un utente del fallback di login con credenziali accede dal form, o ricarica con un
    // session token salvato, fino al successivo retry dell'autologin. Finché è true la sessione si comporta
    // come con autologin disattivato: l'autologin non parte da solo, nemmeno dopo la fine della sessione.
    const [isCredentialLogin, setIsCredentialLogin] = useState(() => Boolean(hasCredentialFallback && token && !isBackendToken(token)));

    // Testi degli errori axios da codice: le istanze leggono l'ultima prop tramite questo
    // ref al momento dell'alert, così un cambio di lingua compare nell'alert successivo
    // anche su un'istanza creata prima del cambio. Il ref si aggiorna in useLayoutEffect, non durante
    // il render (react-hooks/refs): è già aggiornato prima che giri qualsiasi effect o handler.
    const getAxiosErrorMessageRef = useRef(getAxiosErrorMessage);
    useLayoutEffect(() => {
        getAxiosErrorMessageRef.current = getAxiosErrorMessage;
    });
    const getErrorMessage = (status, error) => getAxiosErrorMessageRef.current?.(status, error);

    // Testo dell'alert di sessione scaduta da codice: letto tramite un ref al momento
    // dell'alert, come getAxiosErrorMessage. undefined mantiene il testo di default;
    // qualsiasi altro valore falsy (null, '') non mostra alcun alert (il logout avviene comunque).
    const getSessionExpiredMessageRef = useRef(getSessionExpiredMessage);
    useLayoutEffect(() => {
        getSessionExpiredMessageRef.current = getSessionExpiredMessage;
    });
    const showSessionExpiredAlert = () => {
        const message = getSessionExpiredMessageRef.current?.();
        if (message === undefined) activeAlert('danger', SESSION_EXPIRED_MESSAGE);
        else if (message) activeAlert('danger', message);
    };

    // Il session token in localStorage, o null se non c'è o è illeggibile.
    const readStoredToken = () => {
        try {
            return JSON.parse(localStorage.getItem('accessToken'));
        } catch {
            return null;
        }
    };

    // Rinnovo del token dalla response (ADR 0005): adotta il session token portato da
    // una response riuscita tramite lo stesso setter usato da login(), così state,
    // localStorage e il timer della sessione con scadenza lo seguono. Legge il token
    // salvato al momento della response, non quello catturato alla creazione dell'istanza.
    const renewSessionToken = (newToken) => {

        const currentToken = readStoredToken();

        // Ancora nessuna sessione (response di login()) o logout già avvenuto.
        if (!currentToken) return;

        // Autologin: il backend token non scade mai e non viene mai sostituito.
        if (autoLogin || (backendToken && currentToken === backendToken)) return;

        if (newToken === currentToken) return;

        // Un header non deve mai causare il logout dell'utente: i token senza un exp futuro vengono ignorati.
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

    // Interno: `isStale` (#269) viene passato solo da fetchHeartbeat; la
    // createAxiosInstances pubblica mantiene la sua firma.
    const makeAxiosInstance = async ({ onUnauthorized = logout, onNotFound, onGenericError, isStale } = {}) => {

        const options = { getErrorMessage };
        if (renewTokenFromResponse) options.onTokenRenewed = renewSessionToken;
        if (isStale) options.isStale = isStale;

        const axios = await fetchAxiosConfig(activeAlert, onUnauthorized, onNotFound, onGenericError, options);

        return axios;
    }

    const createAxiosInstances = (onUnauthorized, onNotFound, onGenericError) =>
        makeAxiosInstance({ onUnauthorized, onNotFound, onGenericError });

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

        // La sessione per cui viene inviata la richiesta. Una response che arriva dopo
        // un logout, o dopo un altro login, appartiene a una sessione terminata: non
        // deve né ripristinarla né terminare quella corrente (#265).
        let requestToken = readStoredToken();
        const isSameSession = () => {
            const storedToken = readStoredToken();
            return !!storedToken && storedToken === requestToken;
        };

        try {

            // Gli interceptor saltano i loro side effect (alert, logout sul 401, rinnovo
            // del token dalla response) per una response di una sessione terminata (#269).
            const axiosInstance = await makeAxiosInstance({ isStale: () => !isSameSession() });

            // Il request interceptor legge il token salvato al momento dell'invio:
            // un login arrivato mentre il config si caricava è la sessione richiesta.
            requestToken = readStoredToken();

            const res = await axiosInstance.get(`${heartbeatEndpoint}`);

            if (!isSameSession()) return;

            const newToken = res.headers.token;

            // Un rinnovo senza session token non può tenere viva la sessione:
            // salvarlo lascerebbe "undefined" nello storage e fermerebbe l'heartbeat.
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

    // Restituisce i millisecondi rimasti al session token, o undefined se è mancante,
    // scaduto o non valido (facendo il logout dell'utente con un alert, se presente).
    // Interno: getTokenExpiry espone il tempo al rinnovo, il timer della sessione con
    // scadenza usa direttamente la durata residua.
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

            // La libreria chiama questo controllo solo da effect e handler, mai durante il render: Date.now
            // qui è voluto. Il compiler non può saperlo perché getTokenExpiry è esposta nel context.
            // eslint-disable-next-line react-hooks/purity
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

    // Tempo al rinnovo: la durata residua meno l'anticipo del rinnovo.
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

    // Retry dell'autologin (#212): azzerare l'errore di autologin (e, con un fallback di login con
    // credenziali, il login con credenziali, #213) fa ripartire l'effect di autologin sotto, così la
    // pagina di login mostra il loader finché non termina. Non fa nulla con autologin disattivato, mentre
    // una richiesta di autologin è pending, o mentre l'utente è autenticato (un login con credenziali resta tale).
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

        // Voluto: il primo passaggio deve vedere isAuthenticated a null, così l'autologin riconosce una
        // sessione backend salvata (#97); logout() ha side effect (localStorage) che non stanno nel render.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setIsAuthenticated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Effettua automaticamente il login con il backendToken se l'utente non è autenticato. Evita richieste duplicate controllando che non sia già in corso un login manuale.
    useEffect(() => {
        // Salta anche mentre è pending una richiesta di autologin: il controllo del token
        // al mount che porta isAuthenticated da null a false non deve inviarne un'altra.
        if (autoLoginPendingRef.current) return;

        // Al primo controllo (isAuthenticated ancora null) una sessione backend salvata non ha bisogno
        // dell'autologin; dopo, una host app che imposta isAuthenticated a false lo avvia comunque (#97).
        const restoresBackendSession = isAuthenticated === null && hasBackendSession;

        if (autoLogin && !isAuthenticated && !isLoggingIn && !autoLoginError && !restoresBackendSession && !isCredentialLogin) {
            if (tokenLog) console.log('[Auth]: Tentativo di autologin con backendToken');
            autoLoginPendingRef.current = true;
            // Voluto: l'effect avvia la richiesta HTTP dell'autologin; fetchUser aggiorna gli state del login
            // in corso, e spostare l'avvio fuori dall'effect cambierebbe la sequenza dell'autologin (#97, #213).
            // eslint-disable-next-line react-hooks/set-state-in-effect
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

        // Il backend token non scade mai: solo la sua sessione salta i timer. Un session token
        // li mantiene anche quando l'autologin è configurato (#99).
        if (isBackendToken(token)) return;

        // Arma il timer della sessione con scadenza con la durata calcolata ora, non con
        // uno state che si aggiorna solo al render successivo (#104). Voluto anche il setState del
        // controllo (logout o timeout del token): i timer devono partire dalla durata letta in questo momento.
        // eslint-disable-next-line react-hooks/set-state-in-effect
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