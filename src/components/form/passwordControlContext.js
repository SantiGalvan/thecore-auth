import { createContext } from "react";

// Uso interno, non esportato dal pacchetto: solo SmartLogin, deprecato, può togliere il bottone mostra
// password qualunque sia passwordReveal (ADR 0018, punto 7). Va via con SmartLogin nella 1.0.0.
export const PasswordControlContext = createContext(true);
