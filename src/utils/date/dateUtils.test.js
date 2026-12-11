import { describe, it, expect, afterEach } from "vitest";
import { toDatetimeLocalValue, setTime, subtractDays, parseUtcToLocal, toDateValue } from "./dateUtils";
import { setTimeZone, restoreTimeZone } from "../../test/timeZone.js";

describe("dateUtils", () => {
    afterEach(() => restoreTimeZone());

    describe("toDatetimeLocalValue", () => {
        it("formats a date for a datetime-local input, in the user's time zone", () => {
            setTimeZone("Europe/Rome");

            expect(toDatetimeLocalValue(new Date(2025, 5, 3, 9, 5))).toBe("2025-06-03T09:05");
            expect(toDatetimeLocalValue(new Date("2025-06-23T22:30:00Z"))).toBe("2025-06-24T00:30");
        });

        it.each([[null], [undefined], ["2025-06-23"], [1750636800000]])("returns an empty string for %s", (value) => {
            expect(toDatetimeLocalValue(value)).toBe("");
        });
    });

    describe("setTime", () => {
        it("returns the same day at the given time, leaving the original date unchanged", () => {
            const base = new Date(2025, 5, 23, 14, 30, 45, 500);

            const result = setTime(base, 9, 15, 20);

            expect(result).toEqual(new Date(2025, 5, 23, 9, 15, 20, 0));
            expect(base).toEqual(new Date(2025, 5, 23, 14, 30, 45, 500));
        });

        it("sets minutes and seconds to zero when omitted", () => {
            expect(setTime(new Date(2025, 5, 23, 14, 30, 45), 17)).toEqual(new Date(2025, 5, 23, 17, 0, 0));
        });

        it("returns null when the date is not a Date", () => {
            expect(setTime("2025-06-23", 9)).toBeNull();
        });
    });

    describe("subtractDays", () => {
        it("returns the date that many days earlier, leaving the original date unchanged", () => {
            const today = new Date(2025, 5, 23);

            expect(subtractDays(today, 7)).toEqual(new Date(2025, 5, 16));
            expect(today).toEqual(new Date(2025, 5, 23));
        });

        it("crosses month and year boundaries", () => {
            expect(subtractDays(new Date(2026, 0, 3), 5)).toEqual(new Date(2025, 11, 29));
            expect(subtractDays(new Date(2028, 2, 1), 1)).toEqual(new Date(2028, 1, 29));
        });

        it("keeps the local time across a daylight saving change", () => {
            setTimeZone("Europe/Rome");

            expect(subtractDays(new Date(2026, 2, 30, 12, 0), 2)).toEqual(new Date(2026, 2, 28, 12, 0));
        });

        it("returns null when the date is not a Date", () => {
            expect(subtractDays(null, 1)).toBeNull();
        });
    });

    describe("parseUtcToLocal", () => {
        it("returns the same instant in UTC", () => {
            setTimeZone("UTC");

            expect(parseUtcToLocal("2025-06-23T10:00:00Z").toISOString()).toBe("2025-06-23T10:00:00.000Z");
        });

        it("shows the UTC clock time as the local clock time", () => {
            // Intenzionale (#153): l'orologio locale mostra l'ora UTC, quindi 10:00Z si legge 10:00 in UTC+2.
            setTimeZone("Europe/Rome");

            const local = parseUtcToLocal("2025-06-23T10:00:00Z");

            expect([local.getHours(), local.getMinutes()]).toEqual([10, 0]);
        });
    });

    describe("toDateValue", () => {
        it("formats a date for a date input from its local calendar day", () => {
            // Intenzionale (#154): il giorno locale, come toDatetimeLocalValue, così una mezzanotte locale a est di UTC mantiene il suo giorno.
            setTimeZone("Europe/Rome");

            expect(toDateValue(new Date(2026, 11, 25))).toBe("2026-12-25");
            expect(toDateValue(new Date(2025, 0, 5, 23, 59, 59))).toBe("2025-01-05");
        });

        it("keeps the day written in the UTC string of parseUtcToLocal", () => {
            setTimeZone("Europe/Rome");

            expect(toDateValue(parseUtcToLocal("2025-06-23T00:00:00Z"))).toBe("2025-06-23");
        });

        it("gives the previous local day for a UTC midnight west of UTC", () => {
            // Intenzionale (#154): cambio di comportamento a ovest di UTC, registrato nel changelog.
            setTimeZone("America/New_York");

            expect(toDateValue(new Date("2025-06-23T00:00:00Z"))).toBe("2025-06-22");
        });

        it.each([[null], ["2025-06-23"]])("returns an empty string for %s", (value) => {
            expect(toDateValue(value)).toBe("");
        });
    });
});
