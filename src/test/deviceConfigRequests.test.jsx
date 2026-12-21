import "fake-indexeddb/auto";
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CONFIG_NOT_FOUND, fakeAdapter, httpError, respond, stubFetch } from "./network.js";
import { sessionToken } from "./session.js";
import { PROVIDER_TREE_TIMEOUTS, warmUpProviderTree } from "./coldStart.js";

vi.mock("axios", async (importOriginal) =>
    (await import("./network.js")).mockAxiosModule(importOriginal));

// Primo test del file a freddo: vedi src/test/coldStart.js (#363).
vi.setConfig(PROVIDER_TREE_TIMEOUTS);

// Le richieste autenticate seguono l'effective config, device config incluso (#436, ADR 0014).

const BUNDLED_CONFIG = {
    baseUri: "https://bundled-backend.test/api/",
    authenticatedEndpoint: "authenticate",
    usersEndpoint: "users/",
    heartbeatEndpoint: "info/heartbeat",
    firstPrivatePath: "/dashboard/",
    axiosErrors: { unauthorized: "Autenticazione negata", notFound: "Risorsa non trovata", defaultMessage: "Errore generico" },
    alertTimeout: 10000,
    autoLogin: false,
    infiniteSession: false,
    timeDeducted: 60000,
    stopLoaderOnFinish: true,
    clearLoginFormOnError: true,
    sileoToastEnabled: false,
    isDevelopment: true,
};

const DEVICE_BASE_URI = "https://device-backend.test/api/";

const USER = { id: 7, email: "ada@example.it", admin: false };
const CREDENTIALS = { email: "ada@example.it", password: "correct-horse" }; // Credenziali di test finte. secret-check: allow
const LANDING_PAGE_HEADING = `Email: ${USER.email}`;

const DEVICE_CONFIG_DB = "thecore-auth-device-config";

const deleteDeviceConfig = () => new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DEVICE_CONFIG_DB);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
});

// Un device config salvato su questo dispositivo in una visita precedente, nel formato di saveDeviceConfig.
const storeDeviceConfig = (config) => new Promise((resolve, reject) => {
    const request = indexedDB.open(DEVICE_CONFIG_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("deviceConfig", { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("deviceConfig", "readwrite");
        tx.objectStore("deviceConfig").put({ id: "current", config });
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
    };
});

// Ogni backend autentica CREDENTIALS; registra su quale baseURL arriva ogni richiesta.
const backendAuthenticates = () => {
    fakeAdapter.mockImplementation(async (config) => {
        if (config.method === "post" && config.url === BUNDLED_CONFIG.authenticatedEndpoint) {
            const { auth } = JSON.parse(config.data);
            if (auth.email === CREDENTIALS.email && auth.password === CREDENTIALS.password) {
                return { ...respond(config, USER), headers: { token: sessionToken() } };
            }
            throw httpError(config, 401, { error: "Invalid credentials" });
        }
        return respond(config, {});
    });
};

const baseUrlOf = (method, url) =>
    fakeAdapter.mock.calls.map(([config]) => config).find((config) => config.method === method && config.url === url)?.baseURL;

const logIn = async (user) => {
    await user.type(await screen.findByLabelText("Email"), CREDENTIALS.email);
    await user.type(screen.getByLabelText("Password"), CREDENTIALS.password);
    await user.click(screen.getByRole("button", { name: "Accedi" }));
    await screen.findByRole("heading", { name: LANDING_PAGE_HEADING });
};

// La host app della demo, con accanto un bottone con cui l'utente sceglie il device config.
const hostAppWithDevicePicker = async () => {
    const { default: App } = await import("../App.jsx");
    const { useConfig } = await import("../contexts/config/useConfig.js");

    const DevicePicker = () => {
        const { saveDeviceConfig } = useConfig();
        return <button onClick={() => saveDeviceConfig({ baseUri: DEVICE_BASE_URI })}>Use the device backend</button>;
    };

    return (
        <>
            <DevicePicker />
            <App />
        </>
    );
};

// Una host app che conserva il createAxiosInstances del primo render e lo usa più tardi.
const hostAppKeepingCreateAxiosInstances = async () => {
    const { useRef } = await import("react");
    const { useConfig } = await import("../contexts/config/useConfig.js");
    const { useAuth } = await import("../contexts/auth/useAuth.js");

    const HostApp = () => {
        const { saveDeviceConfig } = useConfig();
        const { createAxiosInstances } = useAuth();
        const firstCreateAxiosInstances = useRef(createAxiosInstances);
        const callBackend = async () => (await firstCreateAxiosInstances.current()).get("reports/");
        return (
            <>
                <button onClick={() => saveDeviceConfig({ baseUri: DEVICE_BASE_URI })}>Use the device backend</button>
                <button onClick={callBackend}>Call the backend</button>
            </>
        );
    };

    return <HostApp />;
};

describe("authenticated requests follow the device config", () => {
    beforeAll(warmUpProviderTree);

    let renderAppTree;

    beforeEach(async () => {
        vi.resetModules();
        ({ renderAppTree } = await import("./renderAppTree.jsx"));
        localStorage.clear();
        sessionStorage.clear();
        await deleteDeviceConfig();
        fakeAdapter.mockReset();
        backendAuthenticates();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("logs the user in on the backend of the device config", async () => {
        stubFetch({ config: BUNDLED_CONFIG });
        const user = userEvent.setup();
        renderAppTree({ ui: await hostAppWithDevicePicker() });

        await user.click(await screen.findByRole("button", { name: "Use the device backend" }));
        await logIn(user);

        expect(baseUrlOf("post", BUNDLED_CONFIG.authenticatedEndpoint)).toBe(DEVICE_BASE_URI);
    });

    it("logs the user in with a device config alone, without a bundled config", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        stubFetch({ config: CONFIG_NOT_FOUND });
        await storeDeviceConfig({ ...BUNDLED_CONFIG, baseUri: DEVICE_BASE_URI });
        const user = userEvent.setup();
        renderAppTree();

        await logIn(user);

        expect(screen.getByRole("heading", { name: LANDING_PAGE_HEADING })).toBeVisible();
        expect(baseUrlOf("post", BUNDLED_CONFIG.authenticatedEndpoint)).toBe(DEVICE_BASE_URI);
    });

    it("sends a request to the device backend through a createAxiosInstances kept from before the device config was saved", async () => {
        stubFetch({ config: BUNDLED_CONFIG });
        const user = userEvent.setup();
        renderAppTree({ ui: await hostAppKeepingCreateAxiosInstances() });

        await user.click(await screen.findByRole("button", { name: "Use the device backend" }));
        await user.click(screen.getByRole("button", { name: "Call the backend" }));

        await vi.waitFor(() => expect(baseUrlOf("get", "reports/")).toBe(DEVICE_BASE_URI));
    });
});
