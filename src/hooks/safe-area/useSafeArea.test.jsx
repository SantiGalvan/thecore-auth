import { describe, it, expect, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { useSafeArea } from "./useSafeArea";

// Renderizza l'hook come farebbe una pagina di una host app, dentro un router che parte da `route`; restituisce
// navigate così il test può portare l'utente su un'altra pagina.
const renderSafeArea = (route, ...args) =>
    renderHook(
        () => {
            useSafeArea(...args);
            return useNavigate();
        },
        { wrapper: ({ children }) => <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter> },
    );

const hasSafeArea = () => document.body.classList.contains("with-safe-area");

describe("useSafeArea", () => {
    afterEach(() => {
        document.body.classList.remove("with-safe-area");
    });

    it("leaves the login page, at /, without the safe area by default", () => {
        renderSafeArea("/");

        expect(hasSafeArea()).toBe(false);
    });

    it("applies the safe area on any other page by default", () => {
        renderSafeArea("/dashboard");

        expect(hasSafeArea()).toBe(true);
    });

    it("leaves out exactly the pages it is given, and no longer the login page", () => {
        const { result } = renderSafeArea("/splash", ["/splash", "/kiosk"]);

        expect(hasSafeArea()).toBe(false);

        act(() => result.current("/"));
        expect(hasSafeArea()).toBe(true);

        act(() => result.current("/kiosk"));
        expect(hasSafeArea()).toBe(false);
    });

    it("matches excluded pages exactly, not by prefix", () => {
        renderSafeArea("/splash/intro", ["/splash"]);

        expect(hasSafeArea()).toBe(true);
    });

    it("follows the user from an excluded page to another page and back", () => {
        const { result } = renderSafeArea("/");

        act(() => result.current("/dashboard"));
        expect(hasSafeArea()).toBe(true);

        act(() => result.current("/"));
        expect(hasSafeArea()).toBe(false);
    });

    it("removes the safe area once unmounted", () => {
        const { unmount } = renderSafeArea("/dashboard");

        unmount();

        expect(hasSafeArea()).toBe(false);
    });
});
