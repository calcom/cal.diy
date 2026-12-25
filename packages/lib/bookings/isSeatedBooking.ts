/**
 * Event types can gain seats after bookings already exist.
 * Those legacy bookings have no BookingSeat rows and must keep the regular
 * confirmation / output paths until they are migrated or completed.
 */
export function isSeatedBooking(
  seatsPerTimeSlot: number | null | undefined,
  seatsReferencesCount: number | null | undefined
): boolean {
  return !!seatsPerTimeSlot && (seatsReferencesCount ?? 0) > 0;
}
