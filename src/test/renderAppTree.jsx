import { StrictMode } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App.jsx";
import { AuthProvider } from "../contexts/auth/AuthContext.jsx";
import { ConfigProvider } from "../contexts/config/ConfigContext.jsx";
import { LoadingProvider } from "../contexts/loading/LoadingContext.jsx";
import { AlertProvider } from "../contexts/alert/AlertContext.jsx";
import { LoginFormProvider } from "../contexts/login/LoginFormContext.jsx";
import { ModalProvider } from "../contexts/modal/ModalContext.jsx";

// Tailwind's `hidden` utility, so toBeVisible() sees what a user sees: jsdom loads no CSS.
const ensureHostPageChrome = () => {
    if (!document.getElementById("test-tailwind-hidden")) {
        const style = document.createElement("style");
        style.id = "test-tailwind-hidden";
        style.textContent = ".hidden { display: none; }";
        document.head.appendChild(style);
    }
    // PackageRoutes updates the favicon of index.html.
    if (!document.querySelector("link[rel='icon']")) {
        const icon = document.createElement("link");
        icon.rel = "icon";
        document.head.appendChild(icon);
    }
};

// Renders the provider tree of src/main.jsx around `ui` (default: the demo <App />).
// MemoryRouter replaces BrowserRouter so a test picks the starting URL with `route`.
// Network must be stubbed first: stubFetch() from ./network.js, plus the axios mock.
export const renderAppTree = ({ route = "/", ui = <App /> } = {}) => {
    ensureHostPageChrome();
    return render(
        <StrictMode>
            <MemoryRouter initialEntries={[route]}>
                <LoadingProvider>
                    <ConfigProvider>
                        <AlertProvider>
                            <AuthProvider>
                                <LoginFormProvider>
                                    <ModalProvider>
                                        {ui}
                                    </ModalProvider>
                                </LoginFormProvider>
                            </AuthProvider>
                        </AlertProvider>
                    </ConfigProvider>
                </LoadingProvider>
            </MemoryRouter>
        </StrictMode>
    );
};
