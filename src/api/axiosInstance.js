import axios from "axios";
import { sessionStore } from "../contexts/auth/sessionStore.js";

// /config.json viene caricato una volta per pagina: le chiamate concorrenti condividono
// la stessa promise pending invece di scaricare ognuna il file. Un caricamento fallito
// non finisce in cache, quindi la chiamata successiva riprova.
let configPromise;

// Chiamata senza options.config deprecata (#474, ADR 0014): un solo warning per caricamento
// pagina, anche con più chiamate, e nessun cambio di comportamento fino alla 1.0.0.
const CONFIG_REQUIRED_MESSAGE = "[fetchAxiosConfig]: la chiamata senza config è deprecata, passa { config: useConfig() } come quinto argomento. Dalla 1.0.0 la config è obbligatoria e /config.json non viene più scaricato.";
let hasWarnedMissingConfig = false;

const warnMissingConfig = () => {
    if (hasWarnedMissingConfig) return;

    hasWarnedMissingConfig = true;
    console.warn(CONFIG_REQUIRED_MESSAGE);
};

// Origine normalizzata di un URL (URL porta schema e host in minuscolo e toglie la porta di
// default); un URL relativo si risolve su `base`. null se l'URL non è analizzabile o non ha
// un'origine vera (es. "mailto:", "localhost:3000").
const originOf = (url, base) => {
    try {
        const { origin } = new URL(url, base);
        return origin === 'null' ? null : origin;
    } catch {
        return null;
    }
};

// Origini fidate (ADR 0012): l'origine di baseUri più quelle elencate in trustedOrigins.
// Senza la chiave restituisce null: nessuna restrizione, come prima di ADR 0012.
// Un baseUri non analizzabile non rompe l'istanza: restano fidate solo le origini elencate.
const resolveTrustedOrigins = ({ baseUri, trustedOrigins }) => {
    if (trustedOrigins === undefined) return null;

    const origins = new Set([originOf(baseUri, window.location.href)]);
    origins.delete(null);

    // Una chiave presente ma non array attiva comunque la restrizione: vale come [].
    if (!Array.isArray(trustedOrigins)) {
        console.warn('thecore-auth: trustedOrigins must be an array of origins, treated as []');
        return origins;
    }

    for (const entry of trustedOrigins) {
        // Le voci devono essere URL assoluti: nessuna base.
        const origin = originOf(entry);
        if (origin) origins.add(origin);
        else console.warn(`thecore-auth: trustedOrigins entry ignored, not a valid origin: ${JSON.stringify(entry)}`);
    }

    return origins;
};

// Estrae dal config ciò che serve all'istanza. Un config senza axiosErrors lancia un errore:
// vale come caricamento fallito, sia per /config.json sia per un config passato.
const readAxiosConfig = (data) => {
    const { unauthorized, notFound, defaultMessage } = data.axiosErrors;
    const trustedOrigins = resolveTrustedOrigins(data);
    return { baseURL: data.baseUri, unauthorized, notFound, defaultMessage, trustedOrigins };
};

const loadConfig = () => {
    if (!configPromise) {
        configPromise = fetch('/config.json')
            .then(res => res.json())
            // Anche un config senza axiosErrors è un caricamento fallito: reject così
            // non finisce in cache e la chiamata successiva scarica di nuovo il file.
            .then(readAxiosConfig)
            .catch((err) => {
                configPromise = undefined;
                throw err;
            });
    }

    return configPromise;
};

// Ogni chiamata ottiene la propria istanza axios, così il response interceptor esegue
// le callback del chiamante che l'ha richiesta, non quelle del primo chiamante.
// options.onTokenRenewed(token): chiamata con l'header `Token` di ogni risposta 2xx
// che ne porta uno (rinnovo del token dalla response, ADR 0005). Se il token viene
// davvero adottato lo decide la callback (salvo isStale, sotto).
// options.getErrorMessage(status, error): decide il testo dell'alert di ogni risposta
// di errore, chiamata al momento dell'alert. Una stringa non vuota viene mostrata così
// com'è; undefined ricade sul testo di config.json; null o '' non mostra alcun alert.
// Le callback, la rimozione del token sul 401 e la rejection avvengono comunque.
// options.config: un oggetto config intero (di solito l'effective config di useConfig()); se
// presente, baseUri, axiosErrors e trustedOrigins vengono da lì e /config.json non viene
// scaricato (ADR 0014). L'istanza usa il config del momento in cui viene creata. Solo
// undefined fa scaricare /config.json, con un warning perché dalla 1.0.0 il config è
// obbligatorio (#474): null vale come un config senza axiosErrors.
// options.isStale(): chiamata all'arrivo di una risposta; true significa che la sessione
// per cui era stata inviata la richiesta è terminata, quindi gli interceptor saltano ogni
// side effect sopra (rinnovo, alert, rimozione del token sul 401, callback) e lasciano
// solo passare la response o la rejection (#269).
const fetchAxiosConfig = async (alert, onUnauthorized, onNotFound, onGenericError, options = {}) => {
    try {
        const hasConfig = options?.config !== undefined;
        if (!hasConfig) warnMissingConfig();

        const { baseURL, unauthorized, notFound, defaultMessage, trustedOrigins } = hasConfig
            ? readAxiosConfig(options.config)
            : await loadConfig();

        const instance = axios.create({
            baseURL
        });

        // Senza trustedOrigins ogni origine è fidata (comportamento precedente ad ADR 0012).
        // L'origine della richiesta viene da getUri, che unisce baseURL e url come fa l'invio
        // (un URL assoluto, anche protocol-relative, vale da solo); un URL non analizzabile
        // dà null e conta come non fidato.
        const isTrusted = (config) =>
            !trustedOrigins || trustedOrigins.has(originOf(instance.getUri(config), window.location.href));

        instance.interceptors.request.use(
            (config) => {
                // Verso un'origine non fidata la richiesta parte senza alcuna credenziale.
                // AxiosHeaders.delete ignora le maiuscole, così cade anche "authorization".
                if (!isTrusted(config)) {
                    config.headers.delete('Authorization');
                    return config;
                }

                // Un valore illeggibile vale "nessuna sessione": la richiesta parte senza credenziale (#440).
                const token = sessionStore.getToken();

                if (token) {
                    config.headers.Authorization = `Bearer ${token}`;
                } else if (!config.headers.Authorization) {
                    delete config.headers.Authorization;
                }

                return config;
            }
        );

        const isStale = () => options?.isStale?.() === true;

        instance.interceptors.response.use(
            (response) => {
                const onTokenRenewed = options?.onTokenRenewed;
                const isSuccess = response.status >= 200 && response.status < 300;
                const renewedToken = response.headers?.get?.('token');

                // Un token rinnovato vale solo se arriva da un'origine fidata (ADR 0012).
                if (onTokenRenewed && isSuccess && renewedToken && !isStale() && isTrusted(response.config)) {
                    onTokenRenewed(renewedToken);
                }

                return response;
            },
            (error) => {

                if (error.response && !isStale()) {

                    const { status } = error.response;
                    const showAlert = (configText) => {
                        const text = options?.getErrorMessage?.(status, error);
                        if (text === undefined) alert?.('danger', configText);
                        else if (text) alert?.('danger', text);
                    };

                    switch (status) {
                        case 401:
                            // Ogni useAuthStorage montato vede subito la credenziale rifiutata sparire (#440).
                            sessionStore.clearToken();
                            showAlert(unauthorized);
                            onUnauthorized?.();
                            break;
                        case 404:
                            showAlert(notFound);
                            onNotFound?.(error);
                            break;
                        default:
                            showAlert(`${defaultMessage} ${status || ''} ${error.response.data?.error || ''}`);
                            onGenericError?.(error);
                    }

                }
                return Promise.reject(error);
            }
        );

        return instance;

    } catch (err) {
        console.error(err);
    }
};


export { fetchAxiosConfig };
