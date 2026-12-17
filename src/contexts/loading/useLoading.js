import { createContext, useContext } from "react";

// Il context e l'hook stanno fuori da LoadingContext.jsx: un file .jsx che esporta solo componenti
// mantiene il Fast Refresh della demo app (#416).
const LoadingContext = createContext();

const useLoading = () => {
    const value = useContext(LoadingContext);

    if (value === undefined) throw new Error('Non puoi settare il loading');

    return value;
}

export { LoadingContext, useLoading }
