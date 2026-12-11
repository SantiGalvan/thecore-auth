import { vi } from "vitest";

// Registra i listener che un hook aggancia a un event target del browser (seam S4), così un test può verificare
// che l'unmount li rimuova tutti. Chiamare prima del render; vi.restoreAllMocks() lo annulla.
export const trackListeners = (target) => {
    const add = vi.spyOn(target, "addEventListener");
    const remove = vi.spyOn(target, "removeEventListener");

    // Numero di listener per `type` aggiunti e non ancora rimossi.
    const attached = (type) => {
        const removed = remove.mock.calls.filter(([t]) => t === type).map(([, handler]) => handler);
        return add.mock.calls.filter(([t, handler]) => {
            if (t !== type) return false;
            const index = removed.indexOf(handler);
            if (index === -1) return true;
            removed.splice(index, 1);
            return false;
        }).length;
    };

    return { attached };
};
