import { vi } from "vitest";

// Records the listeners a hook attaches to a browser event target (S4 seam), so a test can check
// that unmounting removes every one of them. Call before rendering; vi.restoreAllMocks() undoes it.
export const trackListeners = (target) => {
    const add = vi.spyOn(target, "addEventListener");
    const remove = vi.spyOn(target, "removeEventListener");

    // Number of listeners for `type` added and not removed yet.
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
