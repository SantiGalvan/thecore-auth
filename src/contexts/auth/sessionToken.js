import { jwtDecode } from 'jwt-decode';

// Classificazione pura del session token (#438): l'unico punto che decide se una credenziale è
// il backend token, un session token valido, scaduto o non valido. Nessun effetto: logout, alert
// e timer restano ad AuthProvider. Interno, non esportato da src/index.js.
//
// Stati:
// - none: nessuna credenziale;
// - backend: il backend token di un'installazione con autologin (non è un JWT e non scade mai);
// - valid: un session token con exp futuro, con la durata residua in ms;
// - expired: un session token scaduto (lo è dal secondo del suo exp);
// - invalid: un token senza exp, o non decodificabile (con l'errore di decodifica in `error`).
export const TOKEN_STATE = Object.freeze({
    NONE: 'none',
    BACKEND: 'backend',
    VALID: 'valid',
    EXPIRED: 'expired',
    INVALID: 'invalid',
});

export const classifySessionToken = (credential, { autoLogin, backendToken, now }) => {

    if (!credential) return { state: TOKEN_STATE.NONE };

    if (isBackendToken(credential, { autoLogin, backendToken })) return { state: TOKEN_STATE.BACKEND };

    let decoded;
    try {
        decoded = jwtDecode(credential);
    } catch (error) {
        return { state: TOKEN_STATE.INVALID, error };
    }

    if (!decoded.exp) return { state: TOKEN_STATE.INVALID };

    // La durata si conta dal secondo corrente, come l'exp del JWT.
    const remainingLifetime = (decoded.exp - Math.floor(now / 1000)) * 1000;

    if (remainingLifetime <= 0) return { state: TOKEN_STATE.EXPIRED };

    return { state: TOKEN_STATE.VALID, remainingLifetime };
};

// Un'unica definizione di backend token, la stessa della documentazione pubblica: autologin
// attivo, backendToken impostato e la credenziale uguale a esso. Non legge il clock, quindi si può
// chiamare anche durante il render.
export const isBackendToken = (credential, { autoLogin, backendToken }) =>
    Boolean(autoLogin && backendToken && credential === backendToken);

// Tempo al rinnovo: la durata residua meno l'anticipo del rinnovo (renewal lead time).
export const toRenewalDelay = (remainingLifetime, timeDeducted) => remainingLifetime && remainingLifetime - timeDeducted;
