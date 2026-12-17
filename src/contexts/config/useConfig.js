import { createContext, useContext } from "react";

// Il context e l'hook stanno fuori da ConfigContext.jsx: un file .jsx che esporta solo componenti
// mantiene il Fast Refresh della demo app (#416).
const ConfigContext = createContext();

const useConfig = () => {
    const value = useContext(ConfigContext);

    if (value === undefined) throw new Error('Non puoi leggere i config');

    return value;
}

export { ConfigContext, useConfig }
