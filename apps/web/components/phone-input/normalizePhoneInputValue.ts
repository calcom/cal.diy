/**
 * Normalizes react-phone-input-2 onChange values.
 * Browser autofill can pass non-string values; ignore those so the booker does not crash.
 */
export function normalizePhoneInputValue(val: unknown): string | null {
  if (typeof val !== "string") return null;
  return val.startsWith("+") ? val : `+${val}`;
}
