import type { Dayjs } from "@calcom/dayjs";
import dayjs from "@calcom/dayjs";
import type { PeriodData } from "@calcom/types/Event";

/**
 * Parses a period boundary date while preserving the intended calendar day for UTC-midnight dates.
 */
const parsePeriodDate = (date: Date | string) => {
  const utcDate = dayjs.utc(date);
  if (!utcDate.isValid()) {
    return null;
  }
  const isUtcMidnight =
    utcDate.hour() === 0 && utcDate.minute() === 0 && utcDate.second() === 0 && utcDate.millisecond() === 0;
  return isUtcMidnight ? dayjs(utcDate.format("YYYY-MM-DD")) : dayjs(date);
};

/**
 * Returns the RANGE period's start date when it begins in a month strictly after `browsingDate`
 * (and the range itself is not inverted). Returns null otherwise.
 */
export const getFutureRangeStartDate = (browsingDate: Dayjs, periodData?: PeriodData): Dayjs | null => {
  if (periodData?.periodType !== "RANGE" || !periodData.periodStartDate) {
    return null;
  }

  const rangeStart = parsePeriodDate(periodData.periodStartDate);
  if (!rangeStart?.isValid()) {
    return null;
  }

  if (periodData.periodEndDate) {
    const rangeEnd = parsePeriodDate(periodData.periodEndDate);
    if (rangeEnd?.isValid() && rangeEnd.isBefore(rangeStart, "day")) {
      return null;
    }
  }

  if (rangeStart.startOf("month").isAfter(browsingDate.startOf("month"))) {
    return rangeStart;
  }

  return null;
};
