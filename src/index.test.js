import { describe, it, expect } from "vitest";
import * as entryPoint from "./index.js";
import * as reactRouterDom from "react-router-dom";

// L'API pubblica del package, senza il re-export di react-router-dom (#241). Scritta a
// mano, non derivata da src/index.js: aggiungere, rimuovere o rinominare un export deve comparire come
// modifica di questa lista in review.
const PUBLIC_EXPORTS = [
    // Context: provider e hook
    "AlertProvider",
    "AuthProvider",
    "ConfigProvider",
    "LoadingProvider",
    "LoginFormProvider",
    "ModalProvider",
    "RouteProvider",
    "useAlert",
    "useAuth",
    "useConfig",
    "useLoading",
    "useLoginForm",
    "useModal",
    "useRoutesInjection",

    // Hook
    "UsePageTitle",
    "useAuthStorage",
    "useClickOutside",
    "useDevice",
    "useEnvironmentInfo",
    "useForm",
    "useIndexedDB",
    "useOrientation",
    "useSafeArea",
    "useStorage",
    "useToast",
    "useViewportHeight",

    // Routing, middleware, layout e pagine
    "AuthAdmin",
    "AuthPage",
    "Dashboard",
    "DefaultLayout",
    "ErrorPage",
    "Login",
    "PackageRoutes",
    "SmartLogin",

    // Componenti
    "Alert",
    "AppHeader",
    "CardInputRange",
    "CardInputTag",
    "ConfigFileReader",
    "ConfigFileReaderAllBrowser",
    "FileDropzone",
    "Header",
    "Input",
    "InputDate",
    "InputGroup",
    "InputLabel",
    "InputStartEndDate",
    "Loader",
    "Loading",
    "LoadingComponent",
    "LoginForm",
    "LogoLoader",
    "MultiSelect",
    "RangeCard",
    "SingleSelect",
    "SwitchRadio",

    // API e utility
    "fetchAxiosConfig",
    "parseUtcToLocal",
    "setTime",
    "subtractDays",
    "toDateValue",
    "toDatetimeLocalValue",

    // Simboli di terze parti riesportati (react-router-dom è riesportato per intero, sotto)
    "ReactDOM",
    "axios",
];

// react-router-dom è una dipendenza condivisa: l'entry riesporta tutta la sua API runtime (#241, ADR 0004).
const ROUTER_EXPORTS = Object.keys(reactRouterDom);

describe("package entry point", () => {
    it("exports exactly the public API and the react-router-dom API", () => {
        const expected = new Set([...PUBLIC_EXPORTS, ...ROUTER_EXPORTS]);
        expect(Object.keys(entryPoint).sort()).toEqual([...expected].sort());
    });

    it.each(["BrowserRouter", "HashRouter", "Link", "NavLink", "Outlet", "Route", "Routes", "useLocation", "useMatch", "useNavigate", "useParams"])(
        "still exports the router symbol %s it exported before the whole router API",
        (name) => expect(entryPoint[name]).toBe(reactRouterDom[name]),
    );

    it.each(["Navigate", "useSearchParams", "createBrowserRouter", "RouterProvider"])(
        "re-exports %s from the same react-router-dom copy the package uses",
        (name) => expect(entryPoint[name]).toBe(reactRouterDom[name]),
    );

    it.each(PUBLIC_EXPORTS)("exports a defined %s", (name) => {
        expect(entryPoint[name]).toBeDefined();
    });
});

// Con `export * from 'react-router-dom'`, un export locale con lo stesso nome vince su quello del router
// senza alcun errore (ES modules): le host app riceverebbero il simbolo del package al posto di quello
// del router. Questa guardia blocca un export del genere in CI (#241).
describe("collision guard between the package's exports and react-router-dom", () => {
    const renameHint = (name) =>
        `"${name}" is both a thecore-auth export and a react-router-dom export: ` +
        `rename the new thecore-auth export (react-router-dom's API is re-exported whole, ADR 0004).`;

    it.each(PUBLIC_EXPORTS)("%s is not also a react-router-dom export", (name) => {
        expect(Object.hasOwn(reactRouterDom, name), renameHint(name)).toBe(false);
    });

    it.each(ROUTER_EXPORTS)("the entry's %s is react-router-dom's own, not shadowed by a package export", (name) => {
        expect(entryPoint[name] === reactRouterDom[name], renameHint(name)).toBe(true);
    });
});
