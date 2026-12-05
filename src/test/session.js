const HOUR = 60 * 60 * 1000;

const base64Url = (value) => btoa(JSON.stringify(value)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

// An unsigned session token valid for `validFor` ms from now (fake clock included): the package
// only decodes it.
export const sessionToken = (validFor = HOUR) =>
    `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url({ exp: Math.floor((Date.now() + validFor) / 1000) })}.signature`;

// A session left in storage by an earlier visit, as the login stores it.
export const storeSession = ({ token = sessionToken(), user }) => {
    localStorage.setItem("accessToken", JSON.stringify(token));
    localStorage.setItem("user", JSON.stringify(user));
};
