import { vi } from "vitest";

// Ciò che la host page fornisce e a jsdom manca. Condiviso da renderAppTree e dagli unit test che
// verificano la visibilità o mostrano toast.

// La utility `hidden` di Tailwind, così toBeVisible() vede ciò che vede un utente: jsdom non carica CSS.
export const ensureTailwindHidden = () => {
    if (!document.getElementById("test-tailwind-hidden")) {
        const style = document.createElement("style");
        style.id = "test-tailwind-hidden";
        style.textContent = ".hidden { display: none; }";
        document.head.appendChild(style);
    }
};

// Il `link[rel='icon']` di index.html, che PackageRoutes aggiorna.
export const ensureFavicon = () => {
    if (!document.querySelector("link[rel='icon']")) {
        const icon = document.createElement("link");
        icon.rel = "icon";
        document.head.appendChild(icon);
    }
    return document.querySelector("link[rel='icon']");
};

export const ensureHostPageChrome = () => {
    ensureTailwindHidden();
    ensureFavicon();
};

// Il toaster di Sileo misura i suoi toast con ResizeObserver, che a jsdom manca. Si annulla con
// vi.unstubAllGlobals().
export const stubResizeObserver = () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
};
