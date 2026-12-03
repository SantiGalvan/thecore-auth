import process from "node:process";
import { vi } from "vitest";

// The user's time zone and the current date (seam S4).
//
// Node re-reads process.env.TZ on assignment, so dates built after setTimeZone use that zone.
// TZ belongs to the whole process: this relies on Vitest's default `forks` pool, which runs each
// test file in its own process. Call restoreTimeZone in afterEach.

const ORIGINAL_TZ = process.env.TZ;

export const setTimeZone = (timeZone) => {
    process.env.TZ = timeZone;
};

export const restoreTimeZone = () => {
    if (ORIGINAL_TZ === undefined) delete process.env.TZ;
    else process.env.TZ = ORIGINAL_TZ;
};

// Only Date is faked, so Testing Library's and user-event's timers keep running. Undo with
// vi.useRealTimers().
export const setToday = (date) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(date);
};

// A local date as "YYYY-MM-DD", to compare calendar days in assertions.
export const localDay = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
].join("-");
