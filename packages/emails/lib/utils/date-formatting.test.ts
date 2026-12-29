import { describe, expect, it } from "vitest";

import { formatLongDate } from "./date-formatting";

// 10:15 UTC, before British Summer Time starts, so London is still on GMT.
const START = "2027-03-01T10:15:00.000Z";

describe("formatLongDate", () => {
  it("writes a German date the way German writes it", () => {
    // Regression for #30766: this used to come out as "märz 1, 2027" — lower cased and in
    // English word order — because the already localized names were passed to t() as keys.
    expect(formatLongDate(START, "Europe/Berlin", "de")).toBe("Montag, 1. März 2027");
  });

  it("leaves the English wording unchanged", () => {
    expect(formatLongDate(START, "Europe/London", "en")).toBe("Monday, March 1, 2027");
  });

  it("formats in the recipient's time zone, not UTC", () => {
    // 10:15 UTC is already the 2nd in Tokyo (19:15).
    expect(formatLongDate("2027-03-01T23:30:00.000Z", "Asia/Tokyo", "en")).toBe("Tuesday, March 2, 2027");
  });

  it("falls back to English rather than throwing on a malformed locale tag", () => {
    expect(formatLongDate(START, "Europe/London", "de_DE")).toBe("Monday, March 1, 2027");
  });

  it("localizes for a locale that dayjs has no data for", () => {
    // Catalan is in packages/i18n/locales but not in packages/dayjs/locales.ts, so this path
    // used to depend on t() translating the English names.
    expect(formatLongDate(START, "Europe/Madrid", "ca")).toContain("mar");
    expect(formatLongDate(START, "Europe/Madrid", "ca")).toContain("2027");
    expect(formatLongDate(START, "Europe/Madrid", "ca")).not.toBe("Monday, March 1, 2027");
  });
});
