import axios from "axios";

// /config.json is loaded once per page: concurrent callers share the same
// pending promise instead of each fetching the file. A failed load is not
// cached, so the next call tries again.
let configPromise;

const loadConfig = () => {
    if (!configPromise) {
        configPromise = fetch('/config.json')
            .then(res => res.json())
            .then((data) => {
                // A config without axiosErrors is a failed load too: reject so
                // it is not cached and the next call fetches the file again.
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

// Every call gets its own axios instance, so the response interceptor runs the
// callbacks of the caller that requested it, not those of the first caller.
// options.onTokenRenewed(token): called with the `Token` header of every 2xx
// response that carries one (response token renewal, ADR 0005). Whether the
// token is actually adopted is the callback's decision (unless isStale, below).
// options.getErrorMessage(status, error): decides the alert text of each error
// response, called at alert time. A non-empty string is shown verbatim;
// undefined falls back to the config.json text; null or '' shows no alert.
// The callbacks, the 401 token removal and the rejection happen either way.
// options.isStale(): called when a response arrives; true means the session the
// request was sent for has ended, so the interceptors skip every side effect
// above (renewal, alert, 401 token removal, callbacks) and only pass the
// response or the rejection through (#269).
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
