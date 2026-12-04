import type { SlotInfo } from "@calcom/features/calendars/lib/types";

// AIM: when a lead reschedules, the booker must not offer the time they already hold
// (cal sandbox finding, Mariana #7). Stock cal shows it on purpose so the lead can "keep" it,
// but picking it changes nothing and confused testers.
//
// These helpers are the single place that decides "is this the slot being rescheduled".
// Every booker path uses them: the AIM two-day picker (TwoDayPicker), the month/column date
// pickers (so a day whose only opening is the current slot is not shown as available) and the
// stock time list (AvailableTimes). Fork PR #19 only filtered AvailableTimes, which the two-day
// picker never renders, so every advisor's `annuity-evaluation` (two-day view on) kept showing it.

/**
 * Epoch ms of the booking being rescheduled, or null when this is not a reschedule.
 * Compared as epoch ms because slot.time and the booking's startTime are ISO strings (startTime is
 * typed Date but get-booking serializes it) that can differ in format for the same instant.
 */
export const getReschedulingStartMs = (
  rescheduleUid: string | null | undefined,
  bookingStartTime: Date | string | null | undefined
): number | null => {
  if (!rescheduleUid || !bookingStartTime) return null;
  const ms = new Date(bookingStartTime).getTime();
  return Number.isNaN(ms) ? null : ms;
};

/** Drops the slot that starts at `currentStartMs` from one day's list. */
export const withoutCurrentSlot = <T extends Pick<SlotInfo, "time">>(
  slots: T[],
  currentStartMs: number | null
): T[] =>
  currentStartMs === null ? slots : slots.filter((slot) => new Date(slot.time).getTime() !== currentStartMs);

/**
 * Same as withoutCurrentSlot, for the whole schedule (date -> slots). Outside a reschedule it
 * returns the input object itself, so memoized consumers see no new reference.
 */
export const withoutCurrentSlotInSchedule = <T extends Pick<SlotInfo, "time">>(
  slots: Record<string, T[]> | undefined,
  currentStartMs: number | null
): Record<string, T[]> | undefined => {
  if (!slots || currentStartMs === null) return slots;
  const filtered: Record<string, T[]> = {};
  for (const [date, daySlots] of Object.entries(slots)) {
    filtered[date] = withoutCurrentSlot(daySlots, currentStartMs);
  }
  return filtered;
};
