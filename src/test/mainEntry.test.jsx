import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { stubFetch } from "./network.js";
import { ensureHostPageChrome } from "./hostPage.js";
import { PROVIDER_TREE_TIMEOUTS, warmUpProviderTree } from "./coldStart.js";

vi.mock("axios", async (importOriginal) =>
    (await import("./network.js")).mockAxiosModule(importOriginal));

// Primo test del file a freddo: vedi src/test/coldStart.js (#363).
vi.setConfig(PROVIDER_TREE_TIMEOUTS);

// src/main.jsx monta l'app demo come side effect del suo import e non tiene riferimenti alla root:
// registra ogni root che crea, così ogni test può smontare l'app che ha montato.
const mountedRoots = vi.hoisted(() => []);

vi.mock("react-dom/client", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        createRoot: (...args) => {
            const root = actual.createRoot(...args);
            mountedRoots.push(root);
            return root;
        },
    };
});

const CONFIG = {
    baseUri: "https://backend.test/api/v2/",
    authenticatedEndpoint: "authenticate",
    heartbeatEndpoint: "info/heartbeat",
    firstPrivatePath: "/dashboard/",
    axiosErrors: { unauthorized: "Autenticazione negata", notFound: "Risorsa non trovata", defaultMessage: "Errore generico" },
    autoLogin: false,
    infiniteSession: false,
    sileoToastEnabled: false,
    isDevelopment: false,
};

// La host page di index.html: l'elemento #root, con il browser su `url`.
const openHostPage = (url) => {
    ensureHostPageChrome();
    const root = document.createElement("div");
    root.id = "root";
    document.body.appendChild(root);
    window.history.replaceState({}, "", url);
};

// Carica da capo l'entry point della demo, che monta l'app.
const loadEntryPoint = async () => {
    vi.resetModules();
    await import("../main.jsx");
};

describe("demo entry point (src/main.jsx)", () => {
    beforeAll(async () => {
        await warmUpProviderTree();
        // Il render di warm-up è già smontato: non resta una root da smontare dopo il primo test.
        mountedRoots.splice(0);
    });

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        stubFetch({ config: CONFIG, packageJson: { version: "9.9.9" } });
    });

    afterEach(() => {
        mountedRoots.splice(0).forEach((root) => root.unmount());
        document.getElementById("root")?.remove();
        window.history.replaceState({}, "", "/");
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("mounts the demo app, with the full provider tree, in the host page's root element", async () => {
        openHostPage("/");

        await loadEntryPoint();

        const root = document.getElementById("root");
        expect(await screen.findByRole("button", { name: "Accedi" })).toBeVisible();
        expect(root).toContainElement(screen.getByRole("button", { name: "Accedi" }));
        expect(screen.getByText(/9\.9\.9/)).toBeVisible();
    });

    it("routes by the browser's URL, sending a user who is not authenticated from a private route to the login page", async () => {
        openHostPage("/dashboard/7");

        await loadEntryPoint();

        expect(await screen.findByRole("button", { name: "Accedi" })).toBeVisible();
        await waitFor(() => expect(window.location.pathname).toBe("/"));
    });
});
