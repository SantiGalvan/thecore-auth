import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import { CONFIG_NOT_FOUND, CONFIG_PENDING, stubFetch } from "./network.js";
import { renderAppTree } from "./renderAppTree.jsx";
import { PROVIDER_TREE_TIMEOUTS } from "./coldStart.js";

vi.mock("axios", async (importOriginal) =>
    (await import("./network.js")).mockAxiosModule(importOriginal));

// Primo test del file a freddo: vedi src/test/coldStart.js (#363).
vi.setConfig(PROVIDER_TREE_TIMEOUTS);

describe("host app with a failed config.json load", () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("shows the configuration error page when config.json is missing", async () => {
        stubFetch({ config: CONFIG_NOT_FOUND });

        renderAppTree();

        expect(await screen.findByRole("heading", { name: "Errore" })).toBeVisible();
        expect(screen.getByText(/Creare un file config\.json in public/)).toBeVisible();
        expect(screen.queryByRole("button", { name: "Accedi" })).not.toBeInTheDocument();
    });

    it("shows the configuration error page when config.json cannot be fetched", async () => {
        stubFetch({ config: new TypeError("Failed to fetch") });

        renderAppTree();

        expect(await screen.findByRole("heading", { name: "Errore" })).toBeVisible();
        expect(screen.getByText(/"baseUri": ""/)).toBeVisible();
    });

    it("keeps the configuration error page hidden while config.json is loading", () => {
        stubFetch({ config: CONFIG_PENDING });

        renderAppTree();

        expect(screen.getByRole("heading", { name: "Errore", hidden: true })).not.toBeVisible();
    });
});
