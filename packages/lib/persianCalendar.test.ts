import { describe, expect, it } from "vitest";
import {
  formatGregorianMonthForPersian,
  formatPersianDate,
  formatPersianDay,
  formatPersianMonthSpan,
  getPersianDateParts,
  isPersianLocale,
} from "./persianCalendar";

describe("Persian civil-date display", () => {
  it.each([
    ["2024-03-19", { year: 1402, month: 12, day: 29 }],
    ["2024-03-20", { year: 1403, month: 1, day: 1 }],
    ["2025-03-20", { year: 1403, month: 12, day: 30 }],
    ["2025-03-21", { year: 1404, month: 1, day: 1 }],
    ["2026-03-21", { year: 1405, month: 1, day: 1 }],
  ] as const)("formats %s without shifting its civil day", (iso, expected) => {
    expect(getPersianDateParts(iso)).toEqual(expected);
  });

  it("uses Persian digits and month names for presentation", () => {
    expect(formatPersianDay("2024-03-20")).toBe("۱");
    expect(formatPersianDate("2024-03-20")).toContain("فروردین");
    expect(formatGregorianMonthForPersian("2024-03-20")).toContain("مارس");
    expect(formatPersianMonthSpan("2024-03-01", "2024-03-31")).toContain("اسفند");
    expect(formatPersianMonthSpan("2024-03-01", "2024-03-31")).toContain("فروردین");
  });

  it("rejects normalized or invalid ISO dates", () => {
    for (const iso of ["2024-02-30", "2024-13-01", "2024-3-20", "invalid"]) {
      expect(() => getPersianDateParts(iso)).toThrow(RangeError);
    }
  });

  it("does not opt other locales into Persian formatting", () => {
    expect(isPersianLocale("fa")).toBe(true);
    expect(isPersianLocale("fa-IR")).toBe(true);
    expect(isPersianLocale("ar")).toBe(false);
    expect(isPersianLocale("en")).toBe(false);
    expect(isPersianLocale(undefined)).toBe(false);
  });
});
