import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { LoginFormProvider, useLoginForm } from "../contexts/login/LoginFormContext.jsx";

// Shared by the unit tests of the login pages and the login form. They mock AuthContext and
// ConfigContext through their hooks (seam S3) and render the real LoginFormProvider.

export const USER = { id: 7, email: "ada@example.it" };
export const CREDENTIALS = { email: USER.email, password: "correct-horse" }; // Fake test credentials. secret-check: allow
export const LANDING_PAGE_HEADING = "Landing page";

// A host app customizing the login form through useLoginForm, once, as the docs show.
const HostCustomization = ({ customize }) => {
    const loginForm = useLoginForm();
    useEffect(() => {
        customize(loginForm);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
};

// Renders `ui` inside the real LoginFormProvider, which gets `providerProps`; `customize` receives
// useLoginForm's value.
export const renderInLoginForm = (ui, { customize, providerProps } = {}) => render(
    <LoginFormProvider {...providerProps}>
        {customize && <HostCustomization customize={customize} />}
        {ui}
    </LoginFormProvider>
);

// Renders a login page at "/", with a landing page at /dashboard/:id to be sent to.
export const renderLoginPage = (page, options) => renderInLoginForm(
    <MemoryRouter initialEntries={["/"]}>
        <Routes>
            <Route path="/" element={page} />
            <Route path="/dashboard/:id" element={<h1>{LANDING_PAGE_HEADING}</h1>} />
        </Routes>
    </MemoryRouter>,
    options
);

export const storeSession = ({ token = "session-token", user = USER } = {}) => { // A fake session token. secret-check: allow
    localStorage.setItem("accessToken", JSON.stringify(token));
    localStorage.setItem("user", JSON.stringify(user));
};

export const typeCredentials = async (user, { email, password } = CREDENTIALS) => {
    await user.type(screen.getByLabelText("Email"), email);
    await user.type(screen.getByLabelText("Password"), password);
};
