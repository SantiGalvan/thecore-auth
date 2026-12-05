import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useCalendar } from "./useCalendar";
import { setTimeZone, restoreTimeZone, setToday, localDay } from "../../test/timeZone.js";

const days = (dates) => dates.map(localDay);

describe("useCalendar", () => {
    afterEach(() => {
        vi.useRealTimers();
        restoreTimeZone();
    });

    describe("public holidays", () => {
        it("lists the Italian public holidays of the given year", () => {
            const { result } = renderHook(() => useCalendar(2026));

            const names = result.current.holidays.map((h) => h.name);
            expect(names).toEqual(expect.arrayContaining([
                "Capodanno", "Domenica di Pasqua", "Lunedì dell’Angelo", "Festa della Repubblica", "Natale",
            ]));
            expect(result.current.holidayMap.get("2026-04-06").name).toBe("Lunedì dell’Angelo");
        });

        it("loads the current year by default", () => {
            setToday(new Date(2027, 2, 1, 12));

            const { result } = renderHook(() => useCalendar());

            expect(result.current.holidayMap.get("2027-03-29").name).toBe("Lunedì dell’Angelo");
            expect(result.current.holidayMap.has("2026-04-06")).toBe(false);
        });

        it("loads another country's holidays", () => {
            const { result } = renderHook(() => useCalendar(2026, "FR"));

            expect(result.current.isHoliday("2026-07-14")).toBe(true);
            expect(result.current.isHoliday("2026-06-02")).toBe(false);
        });

        it("reloads the holidays when the year changes", () => {
            const { result, rerender } = renderHook(({ year }) => useCalendar(year), { initialProps: { year: 2026 } });

            rerender({ year: 2027 });

            expect(result.current.isHoliday("2027-03-29")).toBe(true);
            expect(result.current.isHoliday("2026-04-06")).toBe(false);
        });

        it("reloads the holidays when the country changes", () => {
            const { result, rerender } = renderHook(({ country }) => useCalendar(2026, country), { initialProps: { country: "IT" } });

            rerender({ country: "FR" });

            expect(result.current.isHoliday("2026-07-14")).toBe(true);
            expect(result.current.isHoliday("2026-06-02")).toBe(false);
        });

        it("counts observances such as Mother's Day as holidays", () => {
            // Current behavior, intent unclear: #155
            const { result } = renderHook(() => useCalendar(2026));

            expect(result.current.isHoliday("2026-05-10")).toBe(true);
        });
    });

    describe("isHoliday", () => {
        it.each([
            ["a YYYY-MM-DD string", "2026-12-25"],
            ["a DD/MM/YYYY string", "25/12/2026"],
            ["a Date", new Date(2026, 11, 25)],
            ["a Date late in the evening", new Date(2026, 11, 25, 23, 30)],
        ])("recognises Christmas given as %s", (_, date) => {
            const { result } = renderHook(() => useCalendar(2026));

            expect(result.current.isHoliday(date)).toBe(true);
        });

        it("answers false for a working day", () => {
            const { result } = renderHook(() => useCalendar(2026));

            expect(result.current.isHoliday("2026-12-24")).toBe(false);
            expect(result.current.isHoliday("24/12/2026")).toBe(false);
        });

        it("uses the user's local day outside UTC", () => {
            setTimeZone("Europe/Rome");
            const { result } = renderHook(() => useCalendar(2026));

            expect(result.current.isHoliday(new Date(2026, 11, 25, 0, 30))).toBe(true);
            expect(result.current.isHoliday(new Date(2026, 11, 24, 23, 30))).toBe(false);
        });
    });

    describe("isTodayHoliday", () => {
        it("answers true on a public holiday and false on a working day", () => {
            const { result } = renderHook(() => useCalendar(2026));

            setToday(new Date(2026, 11, 25, 12));
            expect(result.current.isTodayHoliday()).toBe(true);

            vi.setSystemTime(new Date(2026, 11, 24, 12));
            expect(result.current.isTodayHoliday()).toBe(false);
        });

        it("answers for the user's local day just after midnight east of UTC (#150)", () => {
            setTimeZone("Europe/Rome");
            const { result } = renderHook(() => useCalendar(2026));

            setToday(new Date(2026, 11, 25, 0, 30));

            expect(result.current.isTodayHoliday()).toBe(true);
        });

        it("answers for the user's local day in the evening west of UTC (#150)", () => {
            setTimeZone("America/New_York");
            const { result } = renderHook(() => useCalendar(2026));

            setToday(new Date(2026, 11, 24, 20, 0));

            expect(result.current.isTodayHoliday()).toBe(false);
        });
    });

    describe("weeks and days", () => {
        it("returns the Monday-to-Sunday week of a date", () => {
            const { result } = renderHook(() => useCalendar(2026));

            const week = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
            expect(days(result.current.getWeekDays(new Date(2026, 11, 2)))).toEqual(week);
            expect(days(result.current.getWeekDays(new Date(2026, 11, 6)))).toEqual(week);
        });

        it("returns the week of a YYYY-MM-DD day west of UTC (#156)", () => {
            setTimeZone("America/New_York");
            const { result } = renderHook(() => useCalendar(2026));

            expect(localDay(result.current.getWeekDays("2026-11-30")[0])).toBe("2026-11-30");
        });

        it("still returns invalid dates for a YYYY-MM-DD string that is not a real day", () => {
            const { result } = renderHook(() => useCalendar(2026));

            const week = result.current.getWeekDays("2026-13-45");

            expect(week.every((day) => Number.isNaN(day.getTime()))).toBe(true);
        });

        it("keeps a YYYY-MM-DD year below 100 as written", () => {
            const { result } = renderHook(() => useCalendar(2026));

            expect(result.current.getWeekDays("0050-01-01").every((day) => day.getFullYear() <= 50)).toBe(true);
        });

        it("returns the weeks of a month, completed with days of the nearby months", () => {
            const { result } = renderHook(() => useCalendar(2026));

            const weeks = result.current.getWeeksInMonth(11, 2026);

            expect(weeks.map((week) => [localDay(week[0]), localDay(week[6])])).toEqual([
                ["2026-11-30", "2026-12-06"],
                ["2026-12-07", "2026-12-13"],
                ["2026-12-14", "2026-12-20"],
                ["2026-12-21", "2026-12-27"],
                ["2026-12-28", "2027-01-03"],
            ]);
        });

        it("covers the last days of a month that starts on a Sunday (#149)", () => {
            const { result } = renderHook(() => useCalendar(2026));

            const weeks = result.current.getWeeksInMonth(1, 2026);

            expect(weeks.map((week) => localDay(week[0]))).toEqual([
                "2026-01-26", "2026-02-02", "2026-02-09", "2026-02-16", "2026-02-23",
            ]);
        });

        it("adds no extra week to a month that ends on a Sunday", () => {
            const { result } = renderHook(() => useCalendar(2027));

            const weeks = result.current.getWeeksInMonth(1, 2027);

            expect(weeks.map((week) => [localDay(week[0]), localDay(week[6])])).toEqual([
                ["2027-02-01", "2027-02-07"],
                ["2027-02-08", "2027-02-14"],
                ["2027-02-15", "2027-02-21"],
                ["2027-02-22", "2027-02-28"],
            ]);
        });

        it("returns every day of a month, leap February included", () => {
            const { result } = renderHook(() => useCalendar(2028));

            const february = result.current.getDaysInMonth(1, 2028);

            expect(february).toHaveLength(29);
            expect(localDay(february[0])).toBe("2028-02-01");
            expect(localDay(february[28])).toBe("2028-02-29");
        });

        it("uses the current year when the month's year is omitted", () => {
            setToday(new Date(2027, 2, 1, 12));
            const { result } = renderHook(() => useCalendar(2027));

            expect(localDay(result.current.getDaysInMonth(1)[0])).toBe("2027-02-01");
            expect(localDay(result.current.getWeeksInMonth(1)[0][0])).toBe("2027-02-01");
            expect(localDay(result.current.getDaysInMonths(1)[0])).toBe("2027-02-01");
        });

        it("returns the days of consecutive months across the new year", () => {
            const { result } = renderHook(() => useCalendar(2026));

            const range = result.current.getDaysInMonths(10, 2026, 3);

            expect(range).toHaveLength(30 + 31 + 31);
            expect(localDay(range[0])).toBe("2026-11-01");
            expect(localDay(range.at(-1))).toBe("2027-01-31");
        });

        it("returns six months by default", () => {
            const { result } = renderHook(() => useCalendar(2026));

            const range = result.current.getDaysInMonths(0, 2026);

            expect(range).toHaveLength(181);
            expect(localDay(range.at(-1))).toBe("2026-06-30");
        });

        it("returns every day of a year", () => {
            const { result } = renderHook(() => useCalendar(2026));

            const year = result.current.getDaysInYear(2028);

            expect(year).toHaveLength(366);
            expect(localDay(year[0])).toBe("2028-01-01");
            expect(localDay(year.at(-1))).toBe("2028-12-31");
            expect(new Set(days(year)).size).toBe(366);
        });
    });
});
