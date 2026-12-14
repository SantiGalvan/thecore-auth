import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import { stubFetch } from "./network.js";
import { renderAppTree } from "./renderAppTree.jsx";
import { PROVIDER_TREE_TIMEOUTS } from "./coldStart.js";

vi.mock("axios", async (importOriginal) =>
    (await import("./network.js")).mockAxiosModule(importOriginal));

// Primo test del file a freddo: vedi src/test/coldStart.js (#363).
vi.setConfig(PROVIDER_TREE_TIMEOUTS);

const CONFIG = {
    baseUri: "https://backend.test/api/v2/",
    authenticatedEndpoint: "authenticate",
    heartbeatEndpoint: "info/heartbeat",
    firstPrivatePath: "/dashboard/",
    axiosErrors: { unauthorized: "Unauthorized", notFound: "Not found", defaultMessage: "Error" },
    autoLogin: false,
    infiniteSession: false,
    isDevelopment: false,
};

describe("renderAppTree", () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("renders the host app's login page from a readable config.json", async () => {
        stubFetch({ config: CONFIG, packageJson: { version: "9.9.9" } });

        renderAppTree();

        expect(await screen.findByRole("button", { name: "Accedi" })).toBeVisible();
        expect(screen.getByText(/9\.9\.9/)).toBeVisible();
    });
});
