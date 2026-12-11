import axios from "axios";

// /config.json viene caricato una volta per pagina: le chiamate concorrenti condividono
// la stessa promise pending invece di scaricare ognuna il file. Un caricamento fallito
// non finisce in cache, quindi la chiamata successiva riprova.
let configPromise;

const loadConfig = () => {
    if (!configPromise) {
        configPromise = fetch('/config.json')
            .then(res => res.json())
            .then((data) => {
                // Anche un config senza axiosErrors è un caricamento fallito: reject così
                // non finisce in cache e la chiamata successiva scarica di nuovo il file.
                const { unauthorized, notFound, defaultMessage } = data.axiosErrors;
                return { baseURL: data.baseUri, unauthorized, notFound, defaultMessage };
            })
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
// options.isStale(): chiamata all'arrivo di una risposta; true significa che la sessione
// per cui era stata inviata la richiesta è terminata, quindi gli interceptor saltano ogni
// side effect sopra (rinnovo, alert, rimozione del token sul 401, callback) e lasciano
// solo passare la response o la rejection (#269).
const fetchAxiosConfig = async (alert, onUnauthorized, onNotFound, onGenericError, options = {}) => {
    try {
        const { baseURL, unauthorized, notFound, defaultMessage } = await loadConfig();

        const instance = axios.create({
            baseURL
        });

        instance.interceptors.request.use(
            (config) => {
                const token = JSON.parse(localStorage.getItem("accessToken"));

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

                if (onTokenRenewed && isSuccess && renewedToken && !isStale()) {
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
                            localStorage.removeItem('accessToken');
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
