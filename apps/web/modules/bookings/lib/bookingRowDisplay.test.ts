import { describe, expect, it } from "vitest";

import { BookingStatus } from "@calcom/prisma/enums";

import { formatBookingDay, getAttendeeInitials, getBookingStatusBadge } from "./bookingRowDisplay";

describe("formatBookingDay", () => {
  const now = new Date("2026-11-01T12:00:00Z");

  it("renders 'ddd, MMM D' in the user's timezone for the current year", () => {
    expect(formatBookingDay(new Date("2026-11-23T15:00:00Z"), "UTC", "en", now)).toBe("Mon, Nov 23");
  });

  it("uses the user's timezone when it moves the date", () => {
    expect(formatBookingDay(new Date("2026-11-24T02:00:00Z"), "America/New_York", "en", now)).toBe(
      "Mon, Nov 23"
    );
  });

  it("adds the year when the booking is in another year", () => {
    expect(formatBookingDay(new Date("2027-01-04T15:00:00Z"), "UTC", "en", now)).toBe("Mon, Jan 4, 2027");
  });
});

describe("getAttendeeInitials", () => {
  it("uses the first letter of the first and last name", () => {
    expect(getAttendeeInitials({ name: "Robert Miller", email: "r@example.com" })).toBe("RM");
    expect(getAttendeeInitials({ name: "Mary Jane Watson", email: "m@example.com" })).toBe("MW");
  });

  it("uses one letter for a single name", () => {
    expect(getAttendeeInitials({ name: "susan", email: "s@example.com" })).toBe("S");
  });

  it("falls back to the email, then to a question mark", () => {
    expect(getAttendeeInitials({ name: "  ", email: "james@example.com" })).toBe("J");
    expect(getAttendeeInitials(undefined)).toBe("?");
  });
});

describe("getBookingStatusBadge", () => {
  it("maps accepted to the neutral accepted badge", () => {
    expect(getBookingStatusBadge(BookingStatus.ACCEPTED)).toEqual({
      labelKey: "aim_booking_status_accepted",
      tone: "default",
    });
  });

  it("maps pending to the warning pending badge", () => {
    expect(getBookingStatusBadge(BookingStatus.PENDING)).toEqual({
      labelKey: "aim_booking_status_pending",
      tone: "warn",
    });
  });

  it("returns null for statuses that keep their own badges", () => {
    expect(getBookingStatusBadge(BookingStatus.CANCELLED)).toBeNull();
    expect(getBookingStatusBadge(BookingStatus.REJECTED)).toBeNull();
  });
});
