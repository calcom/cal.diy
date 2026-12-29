import getICalUID from "@calcom/emails/lib/getICalUID";
import type { BookingRepository } from "@calcom/features/bookings/repositories/BookingRepository";
import logger from "@calcom/lib/logger";
import { safeStringify } from "@calcom/lib/safeStringify";
import type { RecurringEvent, RecurringSeriesOccurrence } from "@calcom/types/Calendar";
import { RRule } from "rrule";

const log = logger.getSubLogger({ prefix: ["getRecurringSeriesOccurrence"] });

const MAX_RESCHEDULE_CHAIN_LENGTH = 50;
// Occurrences are at least a day apart, while the series RRULE (expanded in UTC) can drift from the
// stored local time by the DST offset, so the nearest RRULE instance within half a day is the occurrence.
const SEARCH_WINDOW_MS = 12 * 60 * 60 * 1000;

/**
 * Returns the start of the series' RRULE instance that matches an occurrence. The series invite repeats
 * the first occurrence's UTC start, so after a DST change it differs from the stored start by an hour.
 */
export function getRecurrenceIdForOccurrence({
  recurringEvent,
  seriesStart,
  occurrenceStart,
}: {
  recurringEvent: Pick<RecurringEvent, "freq" | "interval">;
  seriesStart: Date;
  occurrenceStart: Date;
}): Date | null {
  const rule = new RRule({
    freq: recurringEvent.freq,
    interval: recurringEvent.interval || 1,
    // The series invite's DTSTART has no seconds, so its RECURRENCE-IDs fall on whole minutes.
    dtstart: new Date(Math.floor(seriesStart.getTime() / 60_000) * 60_000),
  });
  const target = occurrenceStart.getTime();
  const candidates = rule.between(
    new Date(target - SEARCH_WINDOW_MS),
    new Date(target + SEARCH_WINDOW_MS),
    true
  );
  if (!candidates.length) return null;

  return candidates.reduce((nearest, candidate) =>
    Math.abs(candidate.getTime() - target) < Math.abs(nearest.getTime() - target) ? candidate : nearest
  );
}

async function findOriginalStartTime({
  bookingRepository,
  bookingUid,
}: {
  bookingRepository: BookingRepository;
  bookingUid: string;
}): Promise<Date | null> {
  let uid: string | null = bookingUid;
  for (let i = 0; uid && i < MAX_RESCHEDULE_CHAIN_LENGTH; i++) {
    const booking = await bookingRepository.findStartTimeAndFromRescheduleByUid({ uid });
    if (!booking) return null;
    if (!booking.fromReschedule) return booking.startTime;
    uid = booking.fromReschedule;
  }
  return null;
}

/**
 * Identifies an occurrence of a recurring series the way the series invite did (its UID plus the
 * occurrence's RECURRENCE-ID), so emails about that one occurrence update it in attendees' calendars.
 * Returns null when the booking can't be matched to the series, so callers keep the previous behavior.
 */
export async function getRecurringSeriesOccurrence({
  bookingRepository,
  bookingUid,
  recurringEventId,
  recurringEvent,
}: {
  bookingRepository: BookingRepository;
  bookingUid: string;
  recurringEventId: string | null | undefined;
  recurringEvent: Pick<RecurringEvent, "freq" | "interval"> | null | undefined;
}): Promise<RecurringSeriesOccurrence | null> {
  if (!recurringEventId || !recurringEvent) return null;

  try {
    const [firstOccurrence, originalStartTime] = await Promise.all([
      bookingRepository.findFirstOriginalByRecurringEventId({ recurringEventId }),
      findOriginalStartTime({ bookingRepository, bookingUid }),
    ]);
    if (!firstOccurrence || !originalStartTime) return null;

    const recurrenceId = getRecurrenceIdForOccurrence({
      recurringEvent,
      seriesStart: firstOccurrence.startTime,
      occurrenceStart: originalStartTime,
    });
    if (!recurrenceId) return null;

    return {
      iCalUID: getICalUID({ event: firstOccurrence, defaultToEventUid: true }),
      recurrenceId: recurrenceId.toISOString(),
    };
  } catch (error) {
    log.error("Could not identify the recurring series occurrence", safeStringify({ bookingUid, error }));
    return null;
  }
}
