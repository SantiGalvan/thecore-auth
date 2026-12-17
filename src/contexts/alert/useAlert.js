import { createContext, useContext } from "react";

// Il context e l'hook stanno fuori da AlertContext.jsx: un file .jsx che esporta solo componenti
// mantiene il Fast Refresh della demo app (#416).
const AlertContext = createContext();

const useAlert = () => {
    const value = useContext(AlertContext);

    if (value === undefined) throw new Error('Non puoi modificare l\'alert');

    return value;
}

export { AlertContext, useAlert }
