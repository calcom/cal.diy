import dayjs from "@calcom/dayjs";
import { BookingStatus } from "@calcom/prisma/enums";

type StatusBadge = {
  labelKey: "aim_booking_status_accepted" | "aim_booking_status_pending";
  tone: "default" | "warn";
};

/**
 * The advisor list shows one status badge per row (Accepted or Pending). Cancelled and rejected
 * rows keep their existing strikethrough and "rejected" badge, so they map to null on purpose
 * instead of inventing a third look.
 */
export function getBookingStatusBadge(status: BookingStatus): StatusBadge | null {
  if (status === BookingStatus.ACCEPTED) return { labelKey: "aim_booking_status_accepted", tone: "default" };
  if (status === BookingStatus.PENDING) return { labelKey: "aim_booking_status_pending", tone: "warn" };
  return null;
}

export function getAttendeeInitials(attendee: { name?: string | null; email?: string | null } | undefined) {
  if (!attendee) return "?";
  const words = (attendee.name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    const first = (attendee.email ?? "").trim().charAt(0);
    return first ? first.toUpperCase() : "?";
  }
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return `${first}${last}`.toUpperCase();
}

/**
 * Mockup date label, "Mon, Nov 23". The year is appended only when it differs from the current
 * one so far-away and past bookings stay unambiguous. `now` is injectable to keep tests stable.
 */
export function formatBookingDay(date: Date | string, timeZone: string | undefined, locale: string, now = new Date()) {
  const zoned = timeZone ? dayjs(date).tz(timeZone) : dayjs(date);
  const isOtherYear = zoned.year() !== now.getUTCFullYear();
  return zoned.locale(locale).format(isOtherYear ? "ddd, MMM D, YYYY" : "ddd, MMM D");
}
