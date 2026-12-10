import { describe, it, expect } from "vitest";
import * as entryPoint from "./index.js";
import * as reactRouterDom from "react-router-dom";

// The package's own public API, without the react-router-dom re-export (#241). Written out by
// hand, not derived from src/index.js: adding, removing or renaming an export must show up as a
// change to this list in review.
const PUBLIC_EXPORTS = [
    // Contexts: providers and hooks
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

    // Hooks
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

    // Routing, middlewares, layout and pages
    "AuthAdmin",
    "AuthPage",
    "Dashboard",
    "DefaultLayout",
    "ErrorPage",
    "Login",
    "PackageRoutes",
    "SmartLogin",

    // Components
    "Alert",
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
    "SingleSelect",
    "SwitchRadio",

    // API and utilities
    "fetchAxiosConfig",
    "parseUtcToLocal",
    "setTime",
    "subtractDays",
    "toDateValue",
    "toDatetimeLocalValue",

    // Re-exported third-party symbols (react-router-dom is re-exported whole, below)
    "ReactDOM",
    "axios",
];

// react-router-dom is a shared dependency: the entry re-exports its whole runtime API (#241, ADR 0004).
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

// With `export * from 'react-router-dom'`, a local export of the same name wins over the router's
// one without any error (ES modules): host apps would get the package's symbol in place of the
// router's. This guard stops such an export in CI (#241).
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
