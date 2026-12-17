import { createContext, useContext } from "react";

// Il context e l'hook stanno fuori da RouteContext.jsx: un file .jsx che esporta solo componenti
// mantiene il Fast Refresh della demo app (#416).
const RouteContext = createContext();

const useRoutesInjection = () => {
    const value = useContext(RouteContext);

    if (value === undefined) {
        throw new Error(
            "Errore: Le rotte non sono state inizializzate correttamente.\n\n" +
            "Soluzione: Assicurati di avvolgere il tuo componente con <RouteProvider>.\n\n" +
            "Esempio:\n\n" +
            "<RouteProvider publicRoutes={[]} privateRoutes={[]}>\n" +
            "   <MyPackageRoutes />\n" +
            "</RouteProvider>"
        );
    }

    return value;
}

export { RouteContext, useRoutesInjection }
