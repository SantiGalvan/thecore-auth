import { describe, it, expect } from "vitest";
import * as entryPoint from "./index.js";

// The public API of the package. Written out by hand, not derived from src/index.js:
// adding, removing or renaming an export must show up as a change to this list in review.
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
    "useCalendar",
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

    // Re-exported third-party symbols
    "BrowserRouter",
    "HashRouter",
    "Link",
    "NavLink",
    "Outlet",
    "ReactDOM",
    "Route",
    "Routes",
    "axios",
    "useLocation",
    "useMatch",
    "useNavigate",
    "useParams",
];

describe("package entry point", () => {
    it("exports exactly the public API", () => {
        expect(Object.keys(entryPoint).sort()).toEqual([...PUBLIC_EXPORTS].sort());
    });

    it.each(PUBLIC_EXPORTS)("exports a defined %s", (name) => {
        expect(entryPoint[name]).toBeDefined();
    });
});
