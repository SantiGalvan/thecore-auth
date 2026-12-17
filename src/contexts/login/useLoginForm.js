import { createContext, useContext } from "react";

// Il context e l'hook stanno fuori da LoginFormContext.jsx: un file .jsx che esporta solo componenti
// mantiene il Fast Refresh della demo app (#416).
const LoginFormContext = createContext();

const useLoginForm = () => {
    const value = useContext(LoginFormContext);

    if (value === undefined) throw new Error('Non puoi modificare La login');

    return value;
}

export { LoginFormContext, useLoginForm }
