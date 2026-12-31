import { afterEach, describe, expect, it } from "vitest";
import dayjs from "../index";

describe("BusinessDaysPlugin nextBusinessDay / prevBusinessDay", () => {
  const originalWorkingWeekdays = dayjs.getWorkingWeekdays();

  afterEach(() => {
    dayjs.setWorkingWeekdays(originalWorkingWeekdays);
  });

  it("finds the adjacent working weekday when only one weekday is configured and starting on it", () => {
    dayjs.setWorkingWeekdays([1]); // Monday only
    const monday = dayjs("2026-01-05");

    const next = monday.nextBusinessDay();
    const prev = monday.prevBusinessDay();

    expect(next.format("YYYY-MM-DD")).toBe("2026-01-12");
    expect(next.isBusinessDay()).toBe(true);
    expect(prev.format("YYYY-MM-DD")).toBe("2025-12-29");
    expect(prev.isBusinessDay()).toBe(true);
  });

  it("finds the nearest working weekday when only one weekday is configured and starting on a non-working day", () => {
    dayjs.setWorkingWeekdays([1]); // Monday only
    const wednesday = dayjs("2026-01-07");

    const next = wednesday.nextBusinessDay();
    const prev = wednesday.prevBusinessDay();

    expect(next.format("YYYY-MM-DD")).toBe("2026-01-12");
    expect(next.isBusinessDay()).toBe(true);
    expect(prev.format("YYYY-MM-DD")).toBe("2026-01-05");
    expect(prev.isBusinessDay()).toBe(true);
  });

  it("skips weekends for a standard Monday–Friday schedule", () => {
    dayjs.setWorkingWeekdays([1, 2, 3, 4, 5]);
    const friday = dayjs("2026-01-09");
    const monday = dayjs("2026-01-05");

    expect(friday.nextBusinessDay().format("YYYY-MM-DD")).toBe("2026-01-12");
    expect(monday.prevBusinessDay().format("YYYY-MM-DD")).toBe("2026-01-02");
  });

  it("terminates within seven days when no working weekdays are configured", () => {
    dayjs.setWorkingWeekdays([]);
    const start = dayjs("2026-01-05");

    expect(start.nextBusinessDay().format("YYYY-MM-DD")).toBe("2026-01-12");
    expect(start.prevBusinessDay().format("YYYY-MM-DD")).toBe("2025-12-29");
  });
});
