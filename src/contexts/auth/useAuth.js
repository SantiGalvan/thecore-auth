import { createContext, useContext } from "react";

// Il context e l'hook stanno fuori da AuthContext.jsx: un file .jsx che esporta solo componenti
// mantiene il Fast Refresh della demo app (#416).
const AuthContext = createContext();

const useAuth = () => {
    const value = useContext(AuthContext);
    if (value === undefined) throw new Error('Non sei dentro al Auth Provider');

    return value;
}

export { AuthContext, useAuth }
