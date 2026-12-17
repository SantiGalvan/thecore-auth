import process from "node:process";
import { vi } from "vitest";

// Il fuso orario dell'utente e la data corrente (seam S4).
//
// Node rilegge process.env.TZ all'assegnazione, così le date create dopo setTimeZone usano quel fuso.
// TZ appartiene all'intero processo: questo si basa sui pool `vmForks` e `forks` (vite.config.js, #418), con
// un processo per worker che esegue un file alla volta. Chiamare restoreTimeZone in afterEach.

const ORIGINAL_TZ = process.env.TZ;

export const setTimeZone = (timeZone) => {
    process.env.TZ = timeZone;
};

export const restoreTimeZone = () => {
    if (ORIGINAL_TZ === undefined) delete process.env.TZ;
    else process.env.TZ = ORIGINAL_TZ;
};

// Viene finto solo Date, così i timer di Testing Library e di user-event continuano a girare. Si annulla con
// vi.useRealTimers().
export const setToday = (date) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(date);
};

// Una data locale come "YYYY-MM-DD", per confrontare giorni di calendario nelle asserzioni.
export const localDay = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
].join("-");
