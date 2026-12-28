import { createContext, useContext } from "react";

// Interno, non esportato dal package. L'autologin non accende isLoading, che per la host app vuol dire
// altro: la pagina di login lo segnala da qui al loader che mostra, anche dentro un componente della host app (#532).
const AutologinRunningContext = createContext(false);

const useAutologinRunning = () => useContext(AutologinRunningContext);

export { AutologinRunningContext, useAutologinRunning }
