import { nameOfDay } from "@calcom/lib/weekday";

type SummaryAvailability = {
  days: number[];
  startTime: Date;
  endTime: Date;
  date?: Date | null;
};

export type WeeklySummaryRow = {
  day: number;
  dayName: string;
  ranges: string[];
};

// Monday first, as in the advisor mockup, regardless of the user's week start setting.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

// Stored times are wall-clock values kept as UTC, so formatting must read them back as UTC.
// This is the same convention availabilityAsString uses.
function minutesOfDay(date: Date) {
  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

export function buildWeeklySummary(
  availability: SummaryAvailability[],
  { locale, hour12 }: { locale: string; hour12?: boolean }
): WeeklySummaryRow[] {
  const format = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    hour12,
    timeZone: "UTC",
  });

  // One pass over the data, bucketed by day, then sorted per day: O(n log n).
  const byDay = new Map<number, { start: number; end: number; label: string }[]>();
  for (const entry of availability) {
    // Date overrides belong to the editor, the weekly summary only shows recurring hours.
    if (entry.date) continue;
    const label = `${format.format(entry.startTime)} – ${format.format(entry.endTime)}`;
    const range = { start: minutesOfDay(entry.startTime), end: minutesOfDay(entry.endTime), label };
    for (const day of entry.days) {
      const list = byDay.get(day);
      if (list) list.push(range);
      else byDay.set(day, [range]);
    }
  }

  return DAY_ORDER.map((day) => ({
    day,
    dayName: nameOfDay(locale, day, "long"),
    ranges: (byDay.get(day) ?? []).sort((a, b) => a.start - b.start || a.end - b.end).map((r) => r.label),
  }));
}
