import { vi } from "vitest";

// Seam S1, network: the only place integration tests and axiosInstance tests replace anything.
// See docs/agents/testing.md ("Seams" and "Isolation traps").

// Fake axios adapter: (config) => Promise<{ data, status, statusText, headers, config }>.
// Kept on globalThis because vi.resetModules() also reloads this module: the axios re-imported
// after a reset must still call the adapter the test configured.
export const fakeAdapter = (globalThis.__thecoreFakeAxiosAdapter ??= vi.fn());

// Factory for vi.mock("axios", ...): the real axios library, every instance wired to fakeAdapter.
// Usage in a test file (vi.mock is hoisted, so import the factory lazily):
//   vi.mock("axios", async (importOriginal) =>
//       (await import("../test/network.js")).mockAxiosModule(importOriginal));
export const mockAxiosModule = async (importOriginal) => {
    const actual = (await importOriginal()).default;
    const create = (cfg) => actual.create({ ...cfg, adapter: fakeAdapter });
    return { default: { ...actual, create } };
};

// A successful adapter response.
export const respond = (config, data = {}, status = 200) =>
    ({ data, status, statusText: String(status), headers: {}, config });

// An adapter rejection carrying `response`, as the response interceptor expects.
export const httpError = (config, status, data = {}) =>
    Object.assign(new Error(`Request failed with status ${status}`), {
        config,
        response: { status, data, headers: {}, config },
    });

// Stubs global fetch, answering by URL:
// - "/config.json": `config`, or a failure when `config` is an Error (rejected fetch)
//   or the string "unreadable" (the body is not JSON);
// - "/package.json": `packageJson`.
// Call vi.unstubAllGlobals() in afterEach.
export const stubFetch = ({ config, packageJson = { version: "0.0.0-test" } } = {}) => {
    const fetchMock = vi.fn(async (url) => {
        if (url === "/config.json") {
            if (config instanceof Error) throw config;
            if (config === "unreadable") {
                return { ok: false, status: 404, json: async () => { throw new SyntaxError("Unexpected token '<'"); } };
            }
            return { ok: true, status: 200, json: async () => config };
        }
        if (url === "/package.json") return { ok: true, status: 200, json: async () => packageJson };
        throw new Error(`Unexpected fetch in test: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
};
