import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { RouteProvider } from "./RouteContext";
import { useRoutesInjection } from "./useRoutesInjection.js";

const PUBLIC_ROUTES = [{ path: "/about", element: <h1>About</h1> }];
const PRIVATE_ROUTES = [{ path: "/reports", element: <h1>Reports</h1> }];

describe("RouteProvider", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("gives the host app's public and private routes to useRoutesInjection", () => {
        const { result } = renderHook(() => useRoutesInjection(), {
            wrapper: ({ children }) => (
                <RouteProvider publicRoutes={PUBLIC_ROUTES} privateRoutes={PRIVATE_ROUTES}>
                    {children}
                </RouteProvider>
            ),
        });

        expect(result.current).toEqual({ publicRoutes: PUBLIC_ROUTES, privateRoutes: PRIVATE_ROUTES });
    });

    it("gives no routes when the host app injects none", () => {
        const { result } = renderHook(() => useRoutesInjection(), { wrapper: RouteProvider });

        expect(result.current).toEqual({ publicRoutes: [], privateRoutes: [] });
    });

    it("tells the host app developer how to wrap the routes when useRoutesInjection has no provider", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(() => renderHook(() => useRoutesInjection())).toThrow(
            /Assicurati di avvolgere il tuo componente con <RouteProvider>[\s\S]*<RouteProvider publicRoutes=\{\[\]\} privateRoutes=\{\[\]\}>/
        );
    });
});
