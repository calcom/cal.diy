import type { Dayjs } from "@calcom/dayjs";
import dayjs from "@calcom/dayjs";
import { withReporting } from "@calcom/lib/sentryWrapper";
import type { IntervalLimitUnit } from "../intervalLimitSchema";

const ONE_DAY_MS = 86_400_000;

function getWallDateInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }

  const asUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour,
    values.minute,
    values.second
  );
  const roundedMs = date.getTime() - (date.getTime() % 1000);
  return (asUtc - roundedMs) / 60_000;
}

function getStartOfDayInTimeZone(wallDate: string, timeZone: string): Dayjs {
  const [year, month, day] = wallDate.split("-").map(Number);
  const midnightUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0);

  // dayjs.tz() resolves ambiguous wall times using the *current* clock offset instead of
  // always picking the first occurrence. Probe both surrounding offsets so ambiguous
  // fall-back midnights deterministically return the earlier instant regardless of today's
  // date, and nonexistent spring-forward midnights fall through to the post-gap instant.
  const earlierOffset = getTimeZoneOffsetMinutes(new Date(midnightUtcMs - ONE_DAY_MS), timeZone);
  const laterOffset = getTimeZoneOffsetMinutes(new Date(midnightUtcMs + ONE_DAY_MS), timeZone);
  const candidateOffsets = [Math.max(earlierOffset, laterOffset), Math.min(earlierOffset, laterOffset)];

  for (const offset of candidateOffsets) {
    const candidateMs = midnightUtcMs - offset * 60_000;
    const candidateDate = new Date(candidateMs);
    if (
      getTimeZoneOffsetMinutes(candidateDate, timeZone) === offset &&
      getWallDateInTimeZone(candidateDate, timeZone) === wallDate
    ) {
      return dayjs(candidateMs).tz(timeZone);
    }
  }

  return dayjs(midnightUtcMs - Math.min(earlierOffset, laterOffset) * 60_000).tz(timeZone);
}

function _getPeriodStartDatesBetween(
  dateFrom: Dayjs,
  dateTo: Dayjs,
  period: IntervalLimitUnit,
  timeZone?: string
): Dayjs[] {
  const dates: Dayjs[] = [];

  if (!timeZone) {
    let startDate = dayjs(dateFrom).startOf(period);
    const endDate = dayjs(dateTo).endOf(period);

    while (startDate.isBefore(endDate)) {
      dates.push(startDate);
      startDate = startDate.add(1, period);
    }
    return dates;
  }

  // Compute both boundary wall-clock dates via Intl and step a UTC calendar cursor:
  // dayjs.startOf/endOf in a target zone can roll back off nonexistent spring-forward
  // midnights depending on host TZ, dayjs.add keeps the initial UTC offset across DST,
  // and tz(zone, true) mis-formats UTC+0 zones (e.g., Europe/London) on non-UTC hosts.
  const startWall = dayjs.utc(getWallDateInTimeZone(dateFrom.toDate(), timeZone));
  let wallDate = period === "day" ? startWall : startWall.startOf(period);
  const lastWallDate = dayjs.utc(getWallDateInTimeZone(dateTo.toDate(), timeZone));

  while (!wallDate.isAfter(lastWallDate)) {
    dates.push(getStartOfDayInTimeZone(wallDate.format("YYYY-MM-DD"), timeZone));
    wallDate = wallDate.add(1, period);
  }
  return dates;
}

export const getPeriodStartDatesBetween = withReporting(
  _getPeriodStartDatesBetween,
  "getPeriodStartDatesBetween"
);
