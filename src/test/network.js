import { vi } from "vitest";

// Seam S1, rete: l'unico punto in cui i test di integrazione e i test di axiosInstance sostituiscono qualcosa.
// Vedi docs/agents/testing.md ("Seams" e "Isolation traps").

// Adapter axios finto: (config) => Promise<{ data, status, statusText, headers, config }>.
// Tenuto su globalThis perché vi.resetModules() ricarica anche questo modulo: l'axios reimportato
// dopo un reset deve comunque chiamare l'adapter configurato dal test.
export const fakeAdapter = (globalThis.__thecoreFakeAxiosAdapter ??= vi.fn());

// Factory per vi.mock("axios", ...): la vera libreria axios, con ogni istanza collegata a fakeAdapter.
// Uso in un file di test (vi.mock subisce l'hoisting, quindi importa la factory in modo lazy):
//   vi.mock("axios", async (importOriginal) =>
//       (await import("../test/network.js")).mockAxiosModule(importOriginal));
export const mockAxiosModule = async (importOriginal) => {
    const actual = (await importOriginal()).default;
    const create = (cfg) => actual.create({ ...cfg, adapter: fakeAdapter });
    return { default: { ...actual, create } };
};

// Una response riuscita dell'adapter.
export const respond = (config, data = {}, status = 200) =>
    ({ data, status, statusText: String(status), headers: {}, config });

// Un reject dell'adapter che porta `response`, come si aspetta il response interceptor.
export const httpError = (config, status, data = {}) =>
    Object.assign(new Error(`Request failed with status ${status}`), {
        config,
        response: { status, data, headers: {}, config },
    });

// Un reject dell'adapter senza `response`: la richiesta è partita ma il server non ha risposto.
export const networkError = (config) =>
    Object.assign(new Error("Network Error"), { config, request: {}, code: "ERR_NETWORK" });

// Valori speciali di `config` per stubFetch.
export const CONFIG_NOT_FOUND = Symbol("config.json answers 404 with a non-JSON body");
export const CONFIG_PENDING = Symbol("config.json never answers");

// Valore speciale di `packageJson` per stubFetch.
export const PACKAGE_JSON_INVALID = Symbol("package.json answers with a body that is not JSON");

// Stubba il fetch globale, rispondendo in base all'URL:
// - "/config.json": `config`; un Error fa fallire il fetch, CONFIG_NOT_FOUND risponde 404 con un
//   body che non è JSON, CONFIG_PENDING non si risolve mai;
// - "/package.json": `packageJson` con status `packageJsonStatus` (default 200); un Error fa fallire
//   il fetch, PACKAGE_JSON_INVALID risponde con un body che non è JSON.
// Chiamare vi.unstubAllGlobals() in afterEach.
export const stubFetch = ({ config, packageJson = { version: "0.0.0-test" }, packageJsonStatus = 200 } = {}) => {
    const fetchMock = vi.fn(async (url) => {
        if (url === "/config.json") {
            if (config instanceof Error) throw config;
            if (config === CONFIG_PENDING) return new Promise(() => {});
            if (config === CONFIG_NOT_FOUND) {
                return { ok: false, status: 404, json: async () => { throw new SyntaxError("Unexpected token '<'"); } };
            }
            return { ok: true, status: 200, json: async () => config };
        }
        if (url === "/package.json") {
            if (packageJson instanceof Error) throw packageJson;
            return {
                ok: packageJsonStatus >= 200 && packageJsonStatus < 300,
                status: packageJsonStatus,
                json: async () => {
                    if (packageJson === PACKAGE_JSON_INVALID) throw new SyntaxError("Unexpected token '<'");
                    return packageJson;
                },
            };
        }
        throw new Error(`Unexpected fetch in test: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
};
