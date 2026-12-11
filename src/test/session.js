const HOUR = 60 * 60 * 1000;

const base64Url = (value) => btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

// Un session token non firmato valido per `validFor` ms da adesso (orologio finto incluso): il package
// si limita a decodificarlo.
export const sessionToken = (validFor = HOUR) =>
    `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url({ exp: Math.floor((Date.now() + validFor) / 1000) })}.signature`;

// Una sessione lasciata nello storage da una visita precedente, come la salva il login.
export const storeSession = ({ token = sessionToken(), user }) => {
    localStorage.setItem("accessToken", JSON.stringify(token));
    localStorage.setItem("user", JSON.stringify(user));
};
