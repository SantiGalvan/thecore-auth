import { describe, it, expect, beforeAll } from "vitest";
import { render, screen } from "@testing-library/react";
import ErrorPage from "./ErrorPage";
import { ensureTailwindHidden } from "../../test/hostPage.js";

const MESSAGE = "config.json not found.\n\nExample:\n{\n    \"baseUri\": \"https://backend.test/\"\n}";

describe("ErrorPage", () => {
    beforeAll(ensureTailwindHidden);

    it("shows the error heading and the message, line breaks included", () => {
        render(<ErrorPage errorShow errorMessage={MESSAGE} />);

        expect(screen.getByRole("heading", { name: "Errore" })).toBeVisible();
        const message = screen.getByText(/config\.json not found\./);
        expect(message).toBeVisible();
        expect(message.textContent).toBe(MESSAGE);
    });

    it("stays on the page, hidden, when it is not to be shown", () => {
        render(<ErrorPage errorShow={false} errorMessage={MESSAGE} />);

        expect(screen.getByRole("heading", { name: "Errore", hidden: true })).not.toBeVisible();
        expect(screen.getByText(/config\.json not found\./)).not.toBeVisible();
    });
});
