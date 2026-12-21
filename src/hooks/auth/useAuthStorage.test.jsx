import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useAuthStorage } from "./useAuthStorage";

describe("useAuthStorage", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it("reads the session token and the user from localStorage", () => {
        localStorage.setItem("accessToken", JSON.stringify("session-token"));
        localStorage.setItem("user", JSON.stringify({ id: 7, name: "Ada" }));

        const { result } = renderHook(() => useAuthStorage());

        expect(result.current.token).toBe("session-token");
        expect(result.current.user).toEqual({ id: 7, name: "Ada" });
    });

    it("starts with no session token and no user, writing nothing to localStorage", () => {
        // #440: leggere non scrive più la stringa "null" per le chiavi assenti.
        const { result } = renderHook(() => useAuthStorage());

        expect(result.current.token).toBeNull();
        expect(result.current.user).toBeNull();
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(localStorage.getItem("user")).toBeNull();
    });

    it("gives every caller the same stored session, after a change and after storage logout", () => {
        // #440: un componente già montato (header, pagina) vede rinnovo e logout fatti altrove.
        const header = renderHook(() => useAuthStorage());
        const page = renderHook(() => useAuthStorage());

        act(() => {
            page.result.current.setToken("session-token");
            page.result.current.setUser({ id: 7 });
        });

        expect(header.result.current.token).toBe("session-token");
        expect(header.result.current.user).toEqual({ id: 7 });

        act(() => header.result.current.storageLogout());

        expect(page.result.current.token).toBeNull();
        expect(page.result.current.user).toBeNull();
    });

    it("stores the session token and the user it is given", () => {
        const { result } = renderHook(() => useAuthStorage());

        act(() => {
            result.current.setToken("session-token");
            result.current.setUser({ id: 7 });
        });

        expect(result.current.token).toBe("session-token");
        expect(result.current.user).toEqual({ id: 7 });
        expect(localStorage.getItem("accessToken")).toBe('"session-token"');
        expect(localStorage.getItem("user")).toBe('{"id":7}');
    });

    it("removes the session token and the user on storage logout, and only them", () => {
        localStorage.setItem("sessionKey", "kept");
        const { result } = renderHook(() => useAuthStorage());
        act(() => {
            result.current.setToken("session-token");
            result.current.setUser({ id: 7 });
        });

        act(() => result.current.storageLogout());

        expect(result.current.token).toBeNull();
        expect(result.current.user).toBeNull();
        expect(localStorage.getItem("accessToken")).toBeNull();
        expect(localStorage.getItem("user")).toBeNull();
        expect(localStorage.getItem("sessionKey")).toBe("kept");
    });

    it("keeps setToken, setUser and storageLogout across renders", () => {
        // Intenzionale (#116): stabili come il setter di useState, così le host app possono elencarli come dipendenze.
        const { result, rerender } = renderHook(() => useAuthStorage());
        const { setToken, setUser, storageLogout } = result.current;

        rerender();

        expect(result.current.setToken).toBe(setToken);
        expect(result.current.setUser).toBe(setUser);
        expect(result.current.storageLogout).toBe(storageLogout);
    });
});
