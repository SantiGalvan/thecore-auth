import process from "node:process";

// The user's time zone (seam S4). Node re-reads process.env.TZ on assignment, so dates built
// after setTimeZone use that zone. Call restoreTimeZone in afterEach.

const ORIGINAL_TZ = process.env.TZ;

export const setTimeZone = (timeZone) => {
    process.env.TZ = timeZone;
};

export const restoreTimeZone = () => {
    if (ORIGINAL_TZ === undefined) delete process.env.TZ;
    else process.env.TZ = ORIGINAL_TZ;
};

// A local date as "YYYY-MM-DD", to compare calendar days in assertions.
export const localDay = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
].join("-");
