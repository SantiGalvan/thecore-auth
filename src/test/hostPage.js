import { vi } from "vitest";

// What the host page provides and jsdom lacks. Shared by renderAppTree and the unit tests that
// assert visibility or show toasts.

// Tailwind's `hidden` utility, so toBeVisible() sees what a user sees: jsdom loads no CSS.
export const ensureTailwindHidden = () => {
    if (!document.getElementById("test-tailwind-hidden")) {
        const style = document.createElement("style");
        style.id = "test-tailwind-hidden";
        style.textContent = ".hidden { display: none; }";
        document.head.appendChild(style);
    }
};

// The `link[rel='icon']` of index.html, which PackageRoutes updates.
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

// Sileo's toaster measures its toasts with ResizeObserver, which jsdom lacks. Undo with
// vi.unstubAllGlobals().
export const stubResizeObserver = () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
};
