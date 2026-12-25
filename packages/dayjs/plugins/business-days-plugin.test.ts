import { afterEach, describe, expect, it } from "vitest";
import dayjs from "../index";

describe("business day navigation", () => {
  const originalWeekdays = dayjs.getWorkingWeekdays();

  afterEach(() => {
    dayjs.setWorkingWeekdays(originalWeekdays);
  });

  it("finds the next Monday when Monday is the only working day", () => {
    dayjs.setWorkingWeekdays([1]);
    const next = dayjs("2026-01-05").nextBusinessDay();

    expect(next.format("YYYY-MM-DD")).toBe("2026-01-12");
    expect(next.isBusinessDay()).toBe(true);
  });

  it("finds the previous Monday across the year boundary", () => {
    dayjs.setWorkingWeekdays([1]);
    const previous = dayjs("2026-01-05").prevBusinessDay();

    expect(previous.format("YYYY-MM-DD")).toBe("2025-12-29");
    expect(previous.isBusinessDay()).toBe(true);
  });

  it("stops at the nearest working day on either side of a weekend", () => {
    dayjs.setWorkingWeekdays([1, 2, 3, 4, 5]);
    expect(dayjs("2026-01-02").nextBusinessDay().format("YYYY-MM-DD")).toBe("2026-01-05");
    expect(dayjs("2026-01-05").prevBusinessDay().format("YYYY-MM-DD")).toBe("2026-01-02");
  });
});
