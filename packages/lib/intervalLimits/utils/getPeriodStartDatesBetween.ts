import type { Dayjs } from "@calcom/dayjs";
import dayjs from "@calcom/dayjs";
import { withReporting } from "@calcom/lib/sentryWrapper";
import type { IntervalLimitUnit } from "../intervalLimitSchema";

function getWallDateInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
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

  // Step a UTC wall-clock date formatted via Intl instead of dayjs.add(1, period):
  // dayjs keeps the initial UTC offset across DST transitions, and tz(zone, true)
  // mis-formats UTC+0 zones (e.g., Europe/London) when the host TZ is non-UTC.
  const initialStart = dayjs(dateFrom).tz(timeZone).startOf(period);
  const endDate = dayjs(dateTo).tz(timeZone).endOf(period);
  let wallDate = dayjs.utc(getWallDateInTimeZone(initialStart.toDate(), timeZone));
  let startDate = dayjs.tz(`${wallDate.format("YYYY-MM-DD")} 00:00:00`, timeZone);

  while (startDate.isBefore(endDate)) {
    dates.push(startDate);
    wallDate = wallDate.add(1, period);
    startDate = dayjs.tz(`${wallDate.format("YYYY-MM-DD")} 00:00:00`, timeZone);
  }
  return dates;
}

export const getPeriodStartDatesBetween = withReporting(
  _getPeriodStartDatesBetween,
  "getPeriodStartDatesBetween"
);
