type SlotRequestEvent =
  | {
      lockTimeZoneToggleOnBookingPage?: boolean | null;
      lockedTimeZone?: string | null;
      schedule?: { timeZone?: string | null } | null;
    }
  | null
  | undefined;

export function getSlotRequestTimezone(event: SlotRequestEvent, preferenceTimezone: string) {
  if (event?.lockTimeZoneToggleOnBookingPage) {
    return event.lockedTimeZone || event.schedule?.timeZone || preferenceTimezone;
  }
  return preferenceTimezone;
}
