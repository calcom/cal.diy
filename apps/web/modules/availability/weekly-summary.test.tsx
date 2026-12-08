import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { buildWeeklySummary } from "./weekly-summary";
import { WeeklySummary } from "./WeeklySummary";

vi.mock("@calcom/lib/hooks/useLocale", () => ({
  useLocale: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

const at = (h: number, m = 0) => new Date(Date.UTC(1970, 0, 1, h, m));
const avail = (days: number[], start: Date, end: Date, date: Date | null = null) => ({
  days,
  startTime: start,
  endTime: end,
  date,
});
const norm = (s: string) => s.replace(/[  ]/g, " ");

describe("buildWeeklySummary", () => {
  const schedule = [avail([1, 2], at(9), at(12)), avail([1, 2], at(13), at(17)), avail([0], at(10), at(11))];

  it("orders days Monday first and Sunday last", () => {
    const rows = buildWeeklySummary(schedule, { locale: "en", hour12: true });
    expect(rows.map((r) => r.day)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it("groups and sorts ranges per day", () => {
    const rows = buildWeeklySummary(schedule, { locale: "en", hour12: true });
    expect(rows[0].ranges.map(norm)).toEqual(["9:00 AM – 12:00 PM", "1:00 PM – 5:00 PM"]);
    expect(rows[6].ranges.map(norm)).toEqual(["10:00 AM – 11:00 AM"]);
  });

  it("leaves days without ranges empty and ignores date overrides", () => {
    const rows = buildWeeklySummary([...schedule, avail([3], at(9), at(10), new Date("2026-12-24"))], {
      locale: "en",
      hour12: true,
    });
    expect(rows[2].ranges).toEqual([]);
  });

  it("formats ranges in 24h", () => {
    const rows = buildWeeklySummary(schedule, { locale: "en", hour12: false });
    expect(rows[0].ranges.map(norm)).toEqual(["09:00 – 12:00", "13:00 – 17:00"]);
  });
});

describe("WeeklySummary", () => {
  it("shows Unavailable for empty days and chips for ranges", () => {
    render(<WeeklySummary availability={[avail([1], at(9), at(12))]} hour12 />);
    expect(screen.getByText(/9:00.*12:00/)).toBeTruthy();
    expect(screen.getAllByText("unavailable")).toHaveLength(6);
  });
});
