import { vi } from "vitest";

// I metodi di console che un'app host può raccogliere nei suoi log.
export const CONSOLE_METHODS = ["log", "info", "debug", "warn", "error"];

// Serializza un valore in profondità, proprietà non enumerabili comprese (message e stack di un
// Error, config.headers di un errore axios): un token annidato ovunque compare nel testo.
const serialize = (value, seen = new WeakSet()) => {
    if (value === null || typeof value !== "object") return String(value);
    if (seen.has(value)) return "[circular]";
    seen.add(value);

    return Object.getOwnPropertyNames(value)
        .map((key) => `${key}: ${serialize(value[key], seen)}`)
        .join(", ");
};

// Spia (e silenzia) ogni metodo di console; restituisce una funzione che dà tutto ciò che è stato
// scritto finora, serializzato, per controllare che un valore non compaia mai.
export const spyConsoleOutput = () => {
    const spies = CONSOLE_METHODS.map((method) => vi.spyOn(console, method).mockImplementation(() => {}));

    return () => spies.flatMap((spy) => spy.mock.calls).flat().map((arg) => serialize(arg)).join("\n");
};
