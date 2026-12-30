import { getLockedTimezone } from "@calcom/features/bookings/Booker/utils/getLockedTimezone";

type SlotRequestEvent = Parameters<typeof getLockedTimezone>[0];

export function getSlotRequestTimezone(event: SlotRequestEvent, preferenceTimezone: string) {
  return getLockedTimezone(event) || preferenceTimezone;
}
