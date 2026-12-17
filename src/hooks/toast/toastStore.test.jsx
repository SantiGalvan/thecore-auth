import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { sileo, Toaster } from "sileo";
import { stubResizeObserver } from "../../test/hostPage.js";

// Il caricamento on demand si basa su questo: il viewport dei toast arriva dopo il primo toast (#423).
describe("sileo's toast store", () => {
    beforeEach(stubResizeObserver);

    afterEach(() => {
        act(() => sileo.clear());
        vi.unstubAllGlobals();
    });

    it("shows a toast created before the toast viewport mounts once it mounts", async () => {
        sileo.success({ title: "Raised early" });

        render(<Toaster />);

        expect(await screen.findByText("Raised early")).toBeInTheDocument();
    });
});
