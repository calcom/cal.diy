import { afterEach, describe, expect, it } from "vitest";
import dayjs from "../index";

const defaultWorkingWeekdays: number[] = dayjs.getWorkingWeekdays();

afterEach(() => {
  dayjs.setWorkingWeekdays(defaultWorkingWeekdays);
  dayjs.setHolidays([]);
});

describe("nextBusinessDay", () => {
  it("skips the weekend on a Monday-to-Friday schedule", () => {
    // 2026-01-09 is a Friday
    const next = dayjs("2026-01-09").nextBusinessDay();

    expect(next.format("YYYY-MM-DD")).toBe("2026-01-12");
    expect(next.isBusinessDay()).toBe(true);
  });

  it("returns the next calendar day when it is a business day", () => {
    // 2026-01-05 is a Monday
    const next = dayjs("2026-01-05").nextBusinessDay();

    expect(next.format("YYYY-MM-DD")).toBe("2026-01-06");
    expect(next.isBusinessDay()).toBe(true);
  });

  it("reaches the same weekday in the next week when it is the only working weekday (#30802)", () => {
    dayjs.setWorkingWeekdays([1]);

    // 2026-01-05 is a Monday; the next business day is Monday 2026-01-12
    const next = dayjs("2026-01-05").nextBusinessDay();

    expect(next.format("YYYY-MM-DD")).toBe("2026-01-12");
    expect(next.isBusinessDay()).toBe(true);
  });
});

describe("prevBusinessDay", () => {
  it("skips the weekend on a Monday-to-Friday schedule", () => {
    // 2026-01-12 is a Monday
    const prev = dayjs("2026-01-12").prevBusinessDay();

    expect(prev.format("YYYY-MM-DD")).toBe("2026-01-09");
    expect(prev.isBusinessDay()).toBe(true);
  });

  it("returns the previous calendar day when it is a business day", () => {
    // 2026-01-06 is a Tuesday
    const prev = dayjs("2026-01-06").prevBusinessDay();

    expect(prev.format("YYYY-MM-DD")).toBe("2026-01-05");
    expect(prev.isBusinessDay()).toBe(true);
  });

  it("reaches the same weekday in the previous week when it is the only working weekday (#30802)", () => {
    dayjs.setWorkingWeekdays([1]);

    // 2026-01-05 is a Monday; the previous business day is Monday 2025-12-29
    const prev = dayjs("2026-01-05").prevBusinessDay();

    expect(prev.format("YYYY-MM-DD")).toBe("2025-12-29");
    expect(prev.isBusinessDay()).toBe(true);
  });
});
