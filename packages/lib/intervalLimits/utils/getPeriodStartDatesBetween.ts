import type { Dayjs } from "@calcom/dayjs";
import dayjs from "@calcom/dayjs";
import { withReporting } from "@calcom/lib/sentryWrapper";
import type { IntervalLimitUnit } from "../intervalLimitSchema";

const ONE_DAY_MS = 86_400_000;

type OpUnitType = Parameters<Dayjs["startOf"]>[0];

type InternalDayjs = Dayjs & {
  $y: number;
  $M: number;
  $D: number;
  $W: number;
  $H: number;
  $m: number;
  $s: number;
  $ms: number;
  $x: {
    $timezone?: string;
    $localOffset?: number;
  };
};

const wallDateFormatterCache = new Map<string, Intl.DateTimeFormat>();
const dateTimePartsFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getWallDateFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = wallDateFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    wallDateFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function getDateTimePartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = dateTimePartsFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    dateTimePartsFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function toIntervalLimitUnit(unit: OpUnitType): IntervalLimitUnit | null {
  if (
    unit === "day" ||
    unit === "days" ||
    unit === "d" ||
    unit === "date" ||
    unit === "dates" ||
    unit === "D"
  )
    return "day";
  if (unit === "week" || unit === "weeks" || unit === "w") return "week";
  if (unit === "month" || unit === "months" || unit === "M") return "month";
  if (unit === "year" || unit === "years" || unit === "y") return "year";
  return null;
}

function getWallDateInTimeZone(date: Date, timeZone: string): string {
  return getWallDateFormatter(timeZone).format(date);
}

function getDateTimePartsInTimeZone(date: Date, timeZone: string): Record<string, number> {
  const parts = getDateTimePartsFormatter(timeZone).formatToParts(date);
  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }
  return values;
}

function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const values = getDateTimePartsInTimeZone(date, timeZone);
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

function getStartOfDayInTimeZoneMs(wallDate: string, timeZone: string): number {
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
      return candidateMs;
    }
  }

  return midnightUtcMs - Math.min(earlierOffset, laterOffset) * 60_000;
}

function getStartOfPeriodInTimeZoneMs(date: Date, period: IntervalLimitUnit, timeZone: string): number {
  const startWall = dayjs.utc(getWallDateInTimeZone(date, timeZone));
  const periodStartWall = period === "day" ? startWall : startWall.startOf(period);
  return getStartOfDayInTimeZoneMs(periodStartWall.format("YYYY-MM-DD"), timeZone);
}

function getEndOfPeriodInTimeZoneMs(date: Date, period: IntervalLimitUnit, timeZone: string): number {
  const startWall = dayjs.utc(getWallDateInTimeZone(date, timeZone));
  const periodStartWall = period === "day" ? startWall : startWall.startOf(period);
  const nextPeriodStartWall = periodStartWall.add(1, period);
  return getStartOfDayInTimeZoneMs(nextPeriodStartWall.format("YYYY-MM-DD"), timeZone) - 1;
}

function toZonedDayjs(epochMs: number, timeZone: string): Dayjs {
  const date = new Date(epochMs);
  const offset = getTimeZoneOffsetMinutes(date, timeZone);
  const wallUtcMs = epochMs + offset * 60_000;
  // Choose $d so dayjs's utc plugin formula ($d - 60_000 * ($offset + ($localOffset || $d.getTimezoneOffset())))
  // evaluates to epochMs natively, keeping clone(), add(), and valueOf() consistent across host timezones
  // (including TZ=Europe/London spring-forward/fall-back and TZ=America/Los_Angeles).
  const hostOff = new Date(wallUtcMs).getTimezoneOffset();
  const instance = dayjs(epochMs + (offset + hostOff) * 60_000).utcOffset(offset, true) as InternalDayjs;
  const wall = getDateTimePartsInTimeZone(date, timeZone);

  instance.$y = wall.year;
  instance.$M = wall.month - 1;
  instance.$D = wall.day;
  instance.$W = new Date(wallUtcMs).getUTCDay();
  instance.$H = wall.hour;
  instance.$m = wall.minute;
  instance.$s = wall.second;
  instance.$ms = ((epochMs % 1000) + 1000) % 1000;
  instance.$x.$timezone = timeZone;
  if (hostOff !== 0) {
    instance.$x.$localOffset = hostOff;
  }

  const originalTz = instance.tz.bind(instance);
  instance.tz = (targetZone?: string, keepLocalTime?: boolean): Dayjs => {
    if (keepLocalTime) return originalTz(targetZone, keepLocalTime);
    const resolvedZone = targetZone ?? (dayjs().tz() as InternalDayjs).$x.$timezone;
    if (!resolvedZone) return originalTz(targetZone, keepLocalTime);
    return toZonedDayjs(epochMs, resolvedZone);
  };

  const originalStartOf = instance.startOf.bind(instance);
  // Day.js implements endOf(unit) by calling startOf(unit, false), so accept and honor the second flag.
  instance.startOf = ((unit: OpUnitType, isStartOf?: boolean): Dayjs => {
    const startOfFlag = isStartOf ?? true;
    const normalized = toIntervalLimitUnit(unit);
    if (normalized) {
      const targetMs = startOfFlag
        ? getStartOfPeriodInTimeZoneMs(date, normalized, timeZone)
        : getEndOfPeriodInTimeZoneMs(date, normalized, timeZone);
      return toZonedDayjs(targetMs, timeZone);
    }
    if (!unit || unit === "millisecond" || unit === "ms") {
      return toZonedDayjs(epochMs, timeZone);
    }
    if (
      unit === "hour" ||
      unit === "h" ||
      unit === "minute" ||
      unit === "m" ||
      unit === "second" ||
      unit === "s"
    ) {
      const wallStart = dayjs.utc(wallUtcMs);
      const shifted = startOfFlag ? wallStart.startOf(unit) : wallStart.endOf(unit);
      return toZonedDayjs(shifted.valueOf() - offset * 60_000, timeZone);
    }
    return (originalStartOf as (u: OpUnitType, s?: boolean) => Dayjs)(unit, startOfFlag);
  }) as Dayjs["startOf"];

  const originalEndOf = instance.endOf.bind(instance);
  instance.endOf = (unit: OpUnitType): Dayjs => {
    const normalized = toIntervalLimitUnit(unit);
    if (!normalized) return originalEndOf(unit);
    return toZonedDayjs(getEndOfPeriodInTimeZoneMs(date, normalized, timeZone), timeZone);
  };

  return instance;
}

function getStartOfDayInTimeZone(wallDate: string, timeZone: string): Dayjs {
  return toZonedDayjs(getStartOfDayInTimeZoneMs(wallDate, timeZone), timeZone);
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

const getPeriodStartDatesBetween = withReporting(_getPeriodStartDatesBetween, "getPeriodStartDatesBetween");

export { getEndOfPeriodInTimeZoneMs, getPeriodStartDatesBetween, getStartOfPeriodInTimeZoneMs, toZonedDayjs };
