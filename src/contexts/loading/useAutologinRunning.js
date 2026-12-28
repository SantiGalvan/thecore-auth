import { createContext, useContext } from "react";

// Interno, non esportato dal package. L'autologin non accende isLoading, che per la host app vuol dire
// altro: la pagina di login lo segnala da qui al loader che mostra, anche dentro un componente della host app (#532).
const AutologinRunningContext = createContext(false);

const useAutologinRunning = () => useContext(AutologinRunningContext);

// Interno. Il setter con cui la pagina di login affida il loader dell'autologin al layout di default, che resta
// montato quando la pagina cambia: un solo loader, con il suo fade-out (#533). null senza quel layout.
const SetAutologinRunningContext = createContext(null);

const useSetAutologinRunning = () => useContext(SetAutologinRunningContext);

export { AutologinRunningContext, useAutologinRunning, SetAutologinRunningContext, useSetAutologinRunning }
