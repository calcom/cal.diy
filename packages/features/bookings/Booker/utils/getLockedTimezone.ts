type LockedTimezoneEvent =
  | {
      lockTimeZoneToggleOnBookingPage?: boolean | null;
      lockedTimeZone?: string | null;
      schedule?: { timeZone?: string | null } | null;
    }
  | null
  | undefined;

/**
 * The zone a locked booking page must display and book in, or null when the
 * page is not locked. This belongs to the page only, never to the visitor
 * preference, so callers write it to the booker store.
 */
export function getLockedTimezone(event: LockedTimezoneEvent): string | null {
  if (!event?.lockTimeZoneToggleOnBookingPage) {
    return null;
  }
  return event.lockedTimeZone || event.schedule?.timeZone || null;
}
