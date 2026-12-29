import type { BookingRepository } from "@calcom/features/bookings/repositories/BookingRepository";
import { APP_NAME } from "@calcom/lib/constants";
import { describe, expect, it, vi } from "vitest";
import { getRecurrenceIdForOccurrence, getRecurringSeriesOccurrence } from "./getRecurringSeriesOccurrence";

const WEEKLY = { freq: 2, interval: 1 };
const DAILY = { freq: 3, interval: 1 };

type StoredBooking = { uid: string; startTime: Date; fromReschedule: string | null };

const buildBookingRepository = ({
  bookings,
  firstOccurrence,
}: {
  bookings: StoredBooking[];
  firstOccurrence: { uid: string; iCalUID: string | null; startTime: Date } | null;
}) => {
  const repository = {
    findStartTimeAndFromRescheduleByUid: vi.fn(async ({ uid }: { uid: string }) => {
      const booking = bookings.find((b) => b.uid === uid);
      return booking ? { startTime: booking.startTime, fromReschedule: booking.fromReschedule } : null;
    }),
    findFirstOriginalByRecurringEventId: vi.fn(async () => firstOccurrence),
  };
  return repository as unknown as BookingRepository & typeof repository;
};

describe("getRecurrenceIdForOccurrence", () => {
  it("returns the RRULE instance in UTC for an occurrence after a DST change", () => {
    // Europe/London, 13:00 local each Friday. The clocks go forward on 28 Mar 2027.
    const recurrenceId = getRecurrenceIdForOccurrence({
      recurringEvent: WEEKLY,
      seriesStart: new Date("2027-03-12T13:00:00Z"),
      occurrenceStart: new Date("2027-04-02T12:00:00Z"),
    });

    expect(recurrenceId?.toISOString()).toBe("2027-04-02T13:00:00.000Z");
  });

  it("returns the series start for the first occurrence", () => {
    const recurrenceId = getRecurrenceIdForOccurrence({
      recurringEvent: WEEKLY,
      seriesStart: new Date("2027-03-12T13:00:00Z"),
      occurrenceStart: new Date("2027-03-12T13:00:00Z"),
    });

    expect(recurrenceId?.toISOString()).toBe("2027-03-12T13:00:00.000Z");
  });

  it("picks the nearest instance for a daily series", () => {
    const recurrenceId = getRecurrenceIdForOccurrence({
      recurringEvent: DAILY,
      seriesStart: new Date("2027-03-26T09:00:00Z"),
      occurrenceStart: new Date("2027-03-29T08:00:00Z"),
    });

    expect(recurrenceId?.toISOString()).toBe("2027-03-29T09:00:00.000Z");
  });

  it("drops the seconds of the series start, as the series invite does", () => {
    const recurrenceId = getRecurrenceIdForOccurrence({
      recurringEvent: WEEKLY,
      seriesStart: new Date("2027-03-12T13:00:30Z"),
      occurrenceStart: new Date("2027-03-19T13:00:30Z"),
    });

    expect(recurrenceId?.toISOString()).toBe("2027-03-19T13:00:00.000Z");
  });

  it("returns null when no instance of the series is near the occurrence", () => {
    const recurrenceId = getRecurrenceIdForOccurrence({
      recurringEvent: { freq: 2, interval: 2 },
      seriesStart: new Date("2027-03-12T13:00:00Z"),
      occurrenceStart: new Date("2027-03-19T13:00:00Z"),
    });

    expect(recurrenceId).toBeNull();
  });
});

describe("getRecurringSeriesOccurrence", () => {
  const firstOccurrence = {
    uid: "first",
    iCalUID: "first@Cal.diy",
    startTime: new Date("2027-03-12T13:00:00Z"),
  };

  it("identifies a cancelled occurrence by the series UID and its RECURRENCE-ID", async () => {
    const bookingRepository = buildBookingRepository({
      bookings: [{ uid: "fourth", startTime: new Date("2027-04-02T12:00:00Z"), fromReschedule: null }],
      firstOccurrence,
    });

    const occurrence = await getRecurringSeriesOccurrence({
      bookingRepository,
      bookingUid: "fourth",
      recurringEventId: "series",
      recurringEvent: WEEKLY,
    });

    expect(occurrence).toEqual({ iCalUID: "first@Cal.diy", recurrenceId: "2027-04-02T13:00:00.000Z" });
    expect(bookingRepository.findFirstOriginalByRecurringEventId).toHaveBeenCalledWith({
      recurringEventId: "series",
    });
  });

  it("uses the originally booked start when the occurrence was already rescheduled", async () => {
    const bookingRepository = buildBookingRepository({
      bookings: [
        { uid: "third", startTime: new Date("2027-03-26T13:00:00Z"), fromReschedule: null },
        { uid: "third-moved", startTime: new Date("2027-03-24T10:00:00Z"), fromReschedule: "third" },
        {
          uid: "third-moved-again",
          startTime: new Date("2027-03-25T15:00:00Z"),
          fromReschedule: "third-moved",
        },
      ],
      firstOccurrence,
    });

    const occurrence = await getRecurringSeriesOccurrence({
      bookingRepository,
      bookingUid: "third-moved-again",
      recurringEventId: "series",
      recurringEvent: WEEKLY,
    });

    expect(occurrence?.recurrenceId).toBe("2027-03-26T13:00:00.000Z");
  });

  it("falls back to the first booking's uid when it has no iCalUID", async () => {
    const bookingRepository = buildBookingRepository({
      bookings: [{ uid: "second", startTime: new Date("2027-03-19T13:00:00Z"), fromReschedule: null }],
      firstOccurrence: { ...firstOccurrence, iCalUID: "" },
    });

    const occurrence = await getRecurringSeriesOccurrence({
      bookingRepository,
      bookingUid: "second",
      recurringEventId: "series",
      recurringEvent: WEEKLY,
    });

    expect(occurrence?.iCalUID).toBe(`first@${APP_NAME}`);
  });

  it("returns null for a booking that is not part of a recurring series", async () => {
    const bookingRepository = buildBookingRepository({ bookings: [], firstOccurrence });

    const occurrence = await getRecurringSeriesOccurrence({
      bookingRepository,
      bookingUid: "single",
      recurringEventId: null,
      recurringEvent: WEEKLY,
    });

    expect(occurrence).toBeNull();
    expect(bookingRepository.findFirstOriginalByRecurringEventId).not.toHaveBeenCalled();
  });

  it("returns null when the series can't be found", async () => {
    const bookingRepository = buildBookingRepository({
      bookings: [{ uid: "fourth", startTime: new Date("2027-04-02T12:00:00Z"), fromReschedule: null }],
      firstOccurrence: null,
    });

    const occurrence = await getRecurringSeriesOccurrence({
      bookingRepository,
      bookingUid: "fourth",
      recurringEventId: "series",
      recurringEvent: WEEKLY,
    });

    expect(occurrence).toBeNull();
  });

  it("returns null instead of throwing when a lookup fails", async () => {
    const bookingRepository = buildBookingRepository({ bookings: [], firstOccurrence });
    bookingRepository.findFirstOriginalByRecurringEventId.mockRejectedValueOnce(new Error("db down"));

    const occurrence = await getRecurringSeriesOccurrence({
      bookingRepository,
      bookingUid: "fourth",
      recurringEventId: "series",
      recurringEvent: WEEKLY,
    });

    expect(occurrence).toBeNull();
  });
});
