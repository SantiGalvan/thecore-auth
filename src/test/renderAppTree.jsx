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
import { ensureHostPageChrome } from "./hostPage.js";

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
