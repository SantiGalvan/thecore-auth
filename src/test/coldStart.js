import { vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { stubFetch } from "./network.js";

// Avvio a freddo dei test di integrazione che montano l'albero completo dei provider (#363).
// Il primo test di ogni file paga il lavoro a freddo: Vite trasforma (e la coverage strumenta) ogni modulo
// dell'albero al primo import, e il primo render e il primo user-event girano su codice V8 non ancora
// ottimizzato. Da solo vale ~2 s; sotto il carico di `npm run test:coverage`, con tutti i worker attivi,
// l'import nel beforeEach ha toccato 9,5 s (hookTimeout di default 10 s) e il corpo del primo test ~5 s
// (testTimeout di default 5 s). Dal secondo test in poi hook e corpo restano sotto 1,2 s.

// Budget di tempo del file: circa il doppio del caso peggiore misurato; un test davvero bloccato fallisce
// comunque. Va applicato con vi.setConfig, che vale solo per il file che lo chiama.
export const PROVIDER_TREE_TIMEOUTS = { testTimeout: 20000, hookTimeout: 20000 };

const WARM_UP_CONFIG = {
    baseUri: "https://backend.test/api/v2/",
    authenticatedEndpoint: "authenticate",
    firstPrivatePath: "/dashboard/",
    axiosErrors: { unauthorized: "Unauthorized", notFound: "Not found", defaultMessage: "Error" },
    autoLogin: false,
    infiniteSession: false,
    sileoToastEnabled: false,
    isDevelopment: false,
};

// Da chiamare in beforeAll: paga una volta, fuori dai test, la trasformazione dell'albero, il primo render
// della pagina di login e il primo user-event. Poi smonta e azzera lo stato dei moduli, così ogni test
// riparte da moduli freschi (già trasformati) come prima: i file che lo usano fanno vi.resetModules() per test.
export const warmUpProviderTree = async () => {
    stubFetch({ config: WARM_UP_CONFIG });
    const { renderAppTree } = await import("./renderAppTree.jsx");
    const { unmount } = renderAppTree();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Email", {}, { timeout: PROVIDER_TREE_TIMEOUTS.hookTimeout }), "a");
    unmount();
    vi.unstubAllGlobals();
    vi.resetModules();
    localStorage.clear();
    sessionStorage.clear();
};
