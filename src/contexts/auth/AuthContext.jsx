import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AuthContext } from "./useAuth.js";
import { jwtDecode } from 'jwt-decode';
import { useNavigate } from "react-router-dom";
import { useConfig } from "../config/useConfig.js";
import { useLoading } from "../loading/useLoading.js";
import { useAlert } from "../alert/useAlert.js";
import { fetchAxiosConfig } from "../../api/axiosInstance.js";
import { useAuthStorage } from "../../hooks/auth/useAuthStorage.jsx";

// Alert per una sessione terminata e per un token corrotto o senza exp (#105).
const SESSION_EXPIRED_MESSAGE = 'Sessione scaduta';
const INVALID_TOKEN_MESSAGE = 'Token non valido';

// Nessun session token né backend token viene mai scritto in console (#377): tokenLog non ha più
// effetto e resta accettato solo fino alla 1.0.0 (ADR 0009), con un warning per caricamento pagina.
const TOKEN_LOG_DEPRECATION_MESSAGE = "[Auth]: la chiave tokenLog di config.json è deprecata e non ha più effetto: i token non vengono mai scritti in console. Verrà rimossa nella 1.0.0; toglila dal config.json.";
let hasWarnedTokenLogDeprecation = false;

// Registra un errore di richiesta senza l'oggetto errore: un errore axios porta la richiesta inviata,
// cioè l'header Authorization con il token e il body con le credenziali di login (#377).
const logRequestError = (description, err) => console.error(`[Auth]: ${description}`, err?.message, err?.response?.status);

const AuthProvider = ({ children, getAxiosErrorMessage, getSessionExpiredMessage }) => {

    const config = useConfig();
    const { heartbeatEndpoint, firstPrivatePath, infiniteSession, timeDeducted, authenticatedEndpoint, autoLogin, autoLoginCredentialFallback, backendToken, useCustomLoginTimeout, stopLoaderOnFinish, customLoginTimeout, tokenLog, timerInfiniteSession, renewTokenFromResponse } = config;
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

    // L'effective config passato a ogni nuova istanza axios (ADR 0014), letto tramite un ref al momento
    // della creazione: anche un createAxiosInstances conservato da un render precedente crea istanze
    // con il config corrente, device config incluso. Si aggiorna in useLayoutEffect come i ref sopra.
    const configRef = useRef(config);
    useLayoutEffect(() => {
        configRef.current = config;
    });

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

        // Un header non deve mai causare il logout dell'utente: i token illeggibili o senza
        // un exp futuro vengono ignorati, senza scrivere nulla in console (#377).
        try {
            const { exp } = jwtDecode(newToken);
            if (!exp || exp <= Math.floor(Date.now() / 1000)) return;
        } catch {
            return;
        }

        setToken(newToken);
    }

    // Interno: `isStale` (#269) viene passato solo da fetchHeartbeat; la
    // createAxiosInstances pubblica mantiene la sua firma.
    const makeAxiosInstance = async ({ onUnauthorized = logout, onNotFound, onGenericError, isStale } = {}) => {

        const options = { getErrorMessage, config: configRef.current };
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

            logRequestError('Login non riuscito:', err);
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

        } catch (err) {
            logRequestError('Heartbeat non riuscito:', err);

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
            const decoded = jwtDecode(checkToken);
            // Se il token non ha exp, consideralo non valido
            if (!decoded.exp) {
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
                logout();
                showSessionExpiredAlert();
                return;
            }

            // Imposta i timer per la sessione
            setTimeoutToken(toRenewalDelay(totalTime));

            return totalTime;

        } catch {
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
            const decoded = jwtDecode(token);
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
            logRequestError('Autologin non riuscito:', err);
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
            // Aggiorna gli state dei timer e heartbeat
            getTokenExpiry(currentToken);
        } else {
            // Token scaduto o non valido → logout
            logout();
        }
    };

    // Deprecazione di tokenLog (#377): un solo warning per caricamento pagina, anche con più
    // render o più mount del provider.
    useEffect(() => {
        if (!tokenLog || hasWarnedTokenLogDeprecation) return;

        hasWarnedTokenLogDeprecation = true;
        console.warn(TOKEN_LOG_DEPRECATION_MESSAGE);
    }, [tokenLog]);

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
            autoLoginPendingRef.current = true;
            // Voluto: l'effect avvia la richiesta HTTP dell'autologin; fetchUser aggiorna gli state del login
            // in corso, e spostare l'avvio fuori dall'effect cambierebbe la sequenza dell'autologin (#97, #213).
            // eslint-disable-next-line react-hooks/set-state-in-effect
            fetchUser(backendToken).finally(() => {
                autoLoginPendingRef.current = false;
            });
        }
    // Voluto: l'effect riparte solo sui cambi dello stato del login. backendToken, hasBackendSession e
    // fetchUser vengono letti dal render in cui riparte; un backendToken nuovo dopo un autologin fallito
    // resta comunque bloccato da autoLoginError (#416).
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

        // Sessione infinita
        let timerToken;
        if (infiniteSession && token && timer) {

            timerToken = setInterval(() => {

                fetchHeartbeat();

            }, intervalTime);
        }

        // Sessione con scadenza del singolo Token
        let expirySession;
        if (!infiniteSession && remainingLifetime) {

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

    // Voluto: i timer si riarmano solo al cambio del token. Un device config che cambia infiniteSession o
    // timerInfiniteSession a runtime non tocca la sessione in corso (ADR 0006) e vale dal prossimo token;
    // logout, fetchHeartbeat e gli altri helper vengono letti dal render in cui i timer si armano (#416).
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

export { AuthProvider }
