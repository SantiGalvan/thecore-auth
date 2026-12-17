import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { LoginFormProvider } from "../contexts/login/LoginFormContext.jsx";
import { useLoginForm } from "../contexts/login/useLoginForm.js";

// Condiviso dagli unit test delle pagine di login e del form di login. Mockano AuthContext e
// ConfigContext tramite i loro hook (seam S3) e renderizzano il vero LoginFormProvider.

export const USER = { id: 7, email: "ada@example.it" };
export const CREDENTIALS = { email: USER.email, password: "correct-horse" }; // Credenziali di test finte. secret-check: allow
export const LANDING_PAGE_HEADING = "Landing page";

// Una host app che personalizza il form di login tramite useLoginForm, una volta, come mostra la documentazione.
const HostCustomization = ({ customize }) => {
    const loginForm = useLoginForm();
    useEffect(() => {
        customize(loginForm);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
};

// Renderizza `ui` dentro il vero LoginFormProvider, che riceve `providerProps`; `customize` riceve
// il valore di useLoginForm.
export const renderInLoginForm = (ui, { customize, providerProps } = {}) => render(
    <LoginFormProvider {...providerProps}>
        {customize && <HostCustomization customize={customize} />}
        {ui}
    </LoginFormProvider>
);

// Renderizza una pagina di login su "/", con una landing page su /dashboard/:id verso cui essere mandati.
export const renderLoginPage = (page, options) => renderInLoginForm(
    <MemoryRouter initialEntries={["/"]}>
        <Routes>
            <Route path="/" element={page} />
            <Route path="/dashboard/:id" element={<h1>{LANDING_PAGE_HEADING}</h1>} />
        </Routes>
    </MemoryRouter>,
    options
);

export const storeSession = ({ token = "session-token", user = USER } = {}) => { // Un session token finto. secret-check: allow
    localStorage.setItem("accessToken", JSON.stringify(token));
    localStorage.setItem("user", JSON.stringify(user));
};

export const typeCredentials = async (user, { email, password } = CREDENTIALS) => {
    await user.type(screen.getByLabelText("Email"), email);
    await user.type(screen.getByLabelText("Password"), password);
};
