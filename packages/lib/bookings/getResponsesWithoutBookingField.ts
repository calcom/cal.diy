import { SystemField } from "@calcom/lib/bookings/SystemField";

/**
 * Booking responses that no booking field asks for anymore, e.g. the answer to a question the host
 * deleted after the booking was made. The booking doesn't store the question's label, only its name.
 */
export function getResponsesWithoutBookingField(
  responses: Record<string, unknown>,
  bookingFields: { name: string }[]
): [string, unknown][] {
  const fieldNames = new Set(bookingFields.map((field) => field.name));
  return Object.entries(responses).filter(([name, response]) => {
    if (!response || (Array.isArray(response) && response.length === 0)) return false;
    return !fieldNames.has(name) && !SystemField.safeParse(name).success;
  });
}
