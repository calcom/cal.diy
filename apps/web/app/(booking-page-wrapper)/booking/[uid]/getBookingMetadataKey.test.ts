import { BookingStatus } from "@calcom/prisma/enums";
import { describe, expect, it } from "vitest";
import { getBookingMetadataKey } from "./getBookingMetadataKey";

describe("getBookingMetadataKey", () => {
  it("returns booking_confirmed for an accepted non-recurring booking", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.ACCEPTED,
        rescheduled: false,
        requiresConfirmation: false,
        isRecurring: false,
      })
    ).toBe("booking_confirmed");
  });

  it("returns booking_confirmed_recurring for an accepted recurring booking", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.ACCEPTED,
        rescheduled: false,
        requiresConfirmation: false,
        isRecurring: true,
      })
    ).toBe("booking_confirmed_recurring");
  });

  it("returns booking_submitted for a pending booking requiring confirmation", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.PENDING,
        rescheduled: false,
        requiresConfirmation: true,
        isRecurring: false,
      })
    ).toBe("booking_submitted");
  });

  it("returns booking_submitted_recurring for a pending recurring booking requiring confirmation", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.PENDING,
        rescheduled: false,
        requiresConfirmation: true,
        isRecurring: true,
      })
    ).toBe("booking_submitted_recurring");
  });

  it("returns booking_confirmed for a pending booking that does not require confirmation", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.PENDING,
        rescheduled: false,
        requiresConfirmation: false,
        isRecurring: false,
      })
    ).toBe("booking_confirmed");
  });

  it("returns event_cancelled for a cancelled booking", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.CANCELLED,
        rescheduled: false,
        requiresConfirmation: false,
        isRecurring: false,
      })
    ).toBe("event_cancelled");
  });

  it("returns event_cancelled for a cancelled recurring booking", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.CANCELLED,
        rescheduled: null,
        requiresConfirmation: false,
        isRecurring: true,
      })
    ).toBe("event_cancelled");
  });

  it("returns event_cancelled for a rejected booking", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.REJECTED,
        rescheduled: false,
        requiresConfirmation: true,
        isRecurring: false,
      })
    ).toBe("event_cancelled");
  });

  it("returns your_event_has_been_rescheduled when rescheduled is true even if status is CANCELLED", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.CANCELLED,
        rescheduled: true,
        requiresConfirmation: false,
        isRecurring: false,
      })
    ).toBe("your_event_has_been_rescheduled");
  });

  it("returns your_event_has_been_rescheduled when rescheduled is true for recurring bookings", () => {
    expect(
      getBookingMetadataKey({
        status: BookingStatus.CANCELLED,
        rescheduled: true,
        requiresConfirmation: false,
        isRecurring: true,
      })
    ).toBe("your_event_has_been_rescheduled");
  });
});
