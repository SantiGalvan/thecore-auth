import axios from "axios";

// /config.json is loaded once per page: concurrent callers share the same
// pending promise instead of each fetching the file. A failed load is not
// cached, so the next call tries again.
let configPromise;

const loadConfig = () => {
    if (!configPromise) {
        configPromise = fetch('/config.json')
            .then(res => res.json())
            .catch((err) => {
                configPromise = undefined;
                throw err;
            });
    }

    return configPromise;
};

// Every call gets its own axios instance, so the response interceptor runs the
// callbacks of the caller that requested it, not those of the first caller.
const fetchAxiosConfig = async (alert, onUnauthorized, onNotFound, onGenericError) => {
    try {
        const data = await loadConfig();
        const baseURL = data.baseUri;
        const { unauthorized, notFound, defaultMessage } = data.axiosErrors;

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

        instance.interceptors.response.use(
            response => response,
            (error) => {

                if (error.response) {

                    switch (error.response.status) {
                        case 401:
                            localStorage.removeItem('accessToken');
                            alert?.('danger', unauthorized);
                            onUnauthorized?.();
                            break;
                        case 404:
                            alert?.('danger', notFound);
                            onNotFound?.(error);
                            break;
                        default:
                            alert?.('danger',`${defaultMessage} ${error.response.status || ''} ${error.response.data.error || ''}`);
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
