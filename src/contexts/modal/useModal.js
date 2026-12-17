import { createContext, useContext } from "react";

// Il context e l'hook stanno fuori da ModalContext.jsx: un file .jsx che esporta solo componenti
// mantiene il Fast Refresh della demo app (#416).
const ModalContext = createContext();

const useModal = () => {
    const value = useContext(ModalContext);

    if (value === undefined) throw new Error('Non sei all\'interno del ModalProvider');

    return value;
}

export { ModalContext, useModal }
