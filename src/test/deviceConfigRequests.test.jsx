import "fake-indexeddb/auto";
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CONFIG_NOT_FOUND, fakeAdapter, httpError, respond, stubFetch } from "./network.js";
import { sessionToken } from "./session.js";
import { PROVIDER_TREE_TIMEOUTS, warmUpProviderTree } from "./coldStart.js";
import { deleteDeviceConfig } from "./deviceConfig.js";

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

const submitCredentials = async (user, { password } = CREDENTIALS) => {
    await user.type(await screen.findByLabelText("Email"), CREDENTIALS.email);
    await user.type(screen.getByLabelText("Password"), password);
    await user.click(screen.getByRole("button", { name: "Accedi" }));
};

const logIn = async (user) => {
    await submitCredentials(user);
    await screen.findByRole("heading", { name: LANDING_PAGE_HEADING });
};

// La host app della demo, con accanto un bottone con cui l'utente sceglie `deviceConfig` come device config.
const hostAppWithDevicePicker = async (deviceConfig = { baseUri: DEVICE_BASE_URI }) => {
    const { default: App } = await import("../App.jsx");
    const { useConfig } = await import("../contexts/config/useConfig.js");

    const DevicePicker = () => {
        const { saveDeviceConfig, deviceConfig: stored } = useConfig();
        return (
            <>
                <button onClick={() => saveDeviceConfig(deviceConfig)}>Use the device config</button>
                {stored && <p>Device config in use</p>}
            </>
        );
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
                <button onClick={() => saveDeviceConfig({ baseUri: DEVICE_BASE_URI })}>Use the device config</button>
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

    it("shows the accessible login that the device config turns on", async () => {
        stubFetch({ config: BUNDLED_CONFIG });
        const user = userEvent.setup();
        renderAppTree({ ui: await hostAppWithDevicePicker({ accessibleLogin: true, passwordReveal: "timed" }) });
        await screen.findByLabelText("Password");
        expect(screen.queryByRole("button", { name: "Mostra password" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Use the device config" }));

        expect(await screen.findByRole("button", { name: "Mostra password" })).toBeVisible();
    });

    it("offers the password reveal only on the device whose config asks for it", async () => {
        stubFetch({ config: { ...BUNDLED_CONFIG, accessibleLogin: true } });
        const user = userEvent.setup();
        renderAppTree({ ui: await hostAppWithDevicePicker({ passwordReveal: "timed" }) });
        await screen.findByLabelText("Password");
        expect(screen.queryByRole("button", { name: "Mostra password" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Use the device config" }));

        expect(await screen.findByRole("button", { name: "Mostra password" })).toBeVisible();
    });

    it("excludes the password reveal when the device config asks for it", async () => {
        stubFetch({ config: { ...BUNDLED_CONFIG, accessibleLogin: true, passwordReveal: "timed" } });
        const user = userEvent.setup();
        renderAppTree({ ui: await hostAppWithDevicePicker({ passwordReveal: "never" }) });
        expect(await screen.findByRole("button", { name: "Mostra password" })).toBeVisible();

        await user.click(screen.getByRole("button", { name: "Use the device config" }));

        await waitFor(() => expect(screen.queryByRole("button", { name: "Mostra password" })).not.toBeInTheDocument());
        expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    });

    it("logs the user in on the backend of the device config", async () => {
        stubFetch({ config: BUNDLED_CONFIG });
        const user = userEvent.setup();
        renderAppTree({ ui: await hostAppWithDevicePicker() });

        await user.click(await screen.findByRole("button", { name: "Use the device config" }));
        await logIn(user);

        expect(baseUrlOf("post", BUNDLED_CONFIG.authenticatedEndpoint)).toBe(DEVICE_BASE_URI);
    });

    it("logs the user in without warning that fetchAxiosConfig needs the config (#474)", async () => {
        const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
        stubFetch({ config: BUNDLED_CONFIG });
        renderAppTree();

        await logIn(userEvent.setup());

        expect(consoleWarn).not.toHaveBeenCalledWith(expect.stringContaining("[fetchAxiosConfig]"));
    });

    it("alerts the axiosErrors text of the device config when the credentials are wrong", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        stubFetch({ config: BUNDLED_CONFIG });
        const user = userEvent.setup();
        renderAppTree({ ui: await hostAppWithDevicePicker({
            axiosErrors: { ...BUNDLED_CONFIG.axiosErrors, unauthorized: "Credenziali del dispositivo negate" },
        }) });

        await user.click(await screen.findByRole("button", { name: "Use the device config" }));
        await submitCredentials(user, { password: "wrong-password" }); // secret-check: allow

        expect(await screen.findByRole("alert")).toHaveTextContent("Credenziali del dispositivo negate");
    });

    it("logs the user in with a device config alone, without a bundled config", async () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        // Una visita precedente: l'utente ha scelto un device config completo su questo dispositivo.
        stubFetch({ config: BUNDLED_CONFIG });
        const firstVisit = renderAppTree({ ui: await hostAppWithDevicePicker({ ...BUNDLED_CONFIG, baseUri: DEVICE_BASE_URI }) });
        await userEvent.setup().click(await screen.findByRole("button", { name: "Use the device config" }));
        await screen.findByText("Device config in use");
        firstVisit.unmount();

        stubFetch({ config: CONFIG_NOT_FOUND });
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

        await user.click(await screen.findByRole("button", { name: "Use the device config" }));
        await user.click(screen.getByRole("button", { name: "Call the backend" }));

        await vi.waitFor(() => expect(baseUrlOf("get", "reports/")).toBe(DEVICE_BASE_URI));
    });
});
