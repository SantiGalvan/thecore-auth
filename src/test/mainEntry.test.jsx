import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { stubFetch } from "./network.js";
import { ensureHostPageChrome } from "./hostPage.js";

vi.mock("axios", async (importOriginal) =>
    (await import("./network.js")).mockAxiosModule(importOriginal));

// src/main.jsx mounts the demo app as a side effect of its import and keeps no handle on the root:
// record each root it creates, so every test can unmount the app it mounted.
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

// The host page of index.html: the #root element, with the browser at `url`.
const openHostPage = (url) => {
    ensureHostPageChrome();
    const root = document.createElement("div");
    root.id = "root";
    document.body.appendChild(root);
    window.history.replaceState({}, "", url);
};

// Loads the demo entry point afresh, which mounts the app.
const loadEntryPoint = async () => {
    vi.resetModules();
    await import("../main.jsx");
};

describe("demo entry point (src/main.jsx)", () => {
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
