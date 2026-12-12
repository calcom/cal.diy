import { SystemField } from "@calcom/lib/bookings/SystemField";

function isPlainValue(value: unknown): value is string | number | boolean | null {
  return value === null || ["string", "number", "boolean"].includes(typeof value);
}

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

/**
 * Display text for a response from getResponsesWithoutBookingField. Booking requests can store any
 * JSON under keys that aren't questions, and String() throws for objects such as {"toString": "x"},
 * so anything other than a plain value or a list of plain values is shown as JSON.
 */
export function formatResponseWithoutBookingField(response: unknown): string {
  if (isPlainValue(response)) return String(response);
  if (Array.isArray(response) && response.every(isPlainValue)) return response.join(",");
  return JSON.stringify(response);
}
