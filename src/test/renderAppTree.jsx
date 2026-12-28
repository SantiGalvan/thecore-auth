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

// Renderizza l'albero dei provider di src/main.jsx attorno a `ui` (default: la <App /> della demo).
// MemoryRouter sostituisce BrowserRouter così un test sceglie l'URL di partenza con `route`.
// `authProps` arriva ad AuthProvider, come le prop che una host app gli passa.
// La rete va stubbata prima: stubFetch() da ./network.js, più il mock di axios.
export const renderAppTree = ({ route = "/", ui = <App />, authProps } = {}) => {
    ensureHostPageChrome();
    return render(
        <StrictMode>
            <MemoryRouter initialEntries={[route]}>
                <LoadingProvider>
                    <ConfigProvider>
                        <AlertProvider>
                            <AuthProvider {...authProps}>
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
