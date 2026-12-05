import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CalendarExample from "./CalendarExample";
import { setToday } from "../../test/timeZone.js";

const dateField = () => screen.getByLabelText("Data");

describe("CalendarExample", () => {
    let user;

    beforeEach(() => {
        setToday(new Date(2026, 11, 3, 12));
        vi.spyOn(console, "log").mockImplementation(() => {});
        user = userEvent.setup();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("lists the public holidays of the current year with their date and type", () => {
        render(<CalendarExample />);

        expect(screen.getByRole("heading", { name: "🎄 Festività 2026" })).toBeVisible();
        const list = screen.getByRole("list");
        expect(list).toHaveTextContent("2026-12-25 00:00:00 - Natale (public)");
        expect(list).toHaveTextContent("2026-05-10 00:00:00 - Festa della mamma (observance)");
        expect(screen.getAllByRole("listitem")).toHaveLength(14);
    });

    it("names the year of the holidays it lists in its heading (#151)", () => {
        vi.setSystemTime(new Date(2027, 2, 1, 12));

        render(<CalendarExample />);

        expect(screen.getByRole("heading", { name: "🎄 Festività 2027" })).toBeVisible();
        expect(screen.getByRole("list")).toHaveTextContent("2027-12-25 00:00:00 - Natale (public)");
    });

    it("tells whether today is a holiday", () => {
        const { unmount } = render(<CalendarExample />);
        expect(screen.getByText(/Oggi è festivo\?/)).toHaveTextContent("Oggi è festivo? ❌");
        unmount();

        vi.setSystemTime(new Date(2026, 11, 25, 12));
        render(<CalendarExample />);
        expect(screen.getByText(/Oggi è festivo\?/)).toHaveTextContent("Oggi è festivo? ✅");
    });

    it("tells that a chosen date is a holiday", async () => {
        render(<CalendarExample />);

        await user.type(dateField(), "2026-12-25");
        await user.click(screen.getByRole("button", { name: "Controlla" }));

        expect(screen.getByText(/La data 2026-12-25 è/)).toHaveTextContent("La data 2026-12-25 è una festività ✅");
    });

    it("tells that a chosen date is not a holiday, and updates the answer on a new check", async () => {
        render(<CalendarExample />);

        await user.type(dateField(), "2026-12-24");
        await user.click(screen.getByRole("button", { name: "Controlla" }));
        expect(screen.getByText(/La data 2026-12-24 è/)).toHaveTextContent("La data 2026-12-24 è non è festiva ❌");

        await user.clear(dateField());
        await user.type(dateField(), "2026-12-26");
        await user.click(screen.getByRole("button", { name: "Controlla" }));
        expect(screen.getByText("una festività ✅")).toBeVisible();
        expect(screen.queryByText("non è festiva ❌")).not.toBeInTheDocument();
    });

    it("answers that a holiday of another year is not a holiday", async () => {
        // Current behavior, intent unclear: #157
        render(<CalendarExample />);

        await user.type(dateField(), "2027-12-25");
        await user.click(screen.getByRole("button", { name: "Controlla" }));

        expect(screen.getByText(/La data 2027-12-25 è/)).toHaveTextContent("La data 2027-12-25 è non è festiva ❌");
    });

    it("gives no answer when checked without a date", async () => {
        render(<CalendarExample />);

        await user.click(screen.getByRole("button", { name: "Controlla" }));

        expect(screen.queryByText(/La data/)).not.toBeInTheDocument();
    });

    it("names the date field Data, and clicking the label focuses it (#152)", async () => {
        render(<CalendarExample />);

        const field = screen.getByLabelText("Data");
        expect(field).toHaveAttribute("type", "date");

        await user.click(screen.getByText("Data"));
        expect(field).toHaveFocus();
    });
});
