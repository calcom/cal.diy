// Basic ISO format validation using string checks
// Without RegExp check, to keep it fast and simple
const isValidISOFormat = (dateStr: string): boolean => {
  if (dateStr.length < 16) return false;

  // Check for required separators
  return dateStr[4] === "-" && dateStr[7] === "-" && dateStr[10] === "T" && dateStr[13] === ":";
};

export const parseSlotTime = (value: string): number => {
  if (!isValidISOFormat(value)) return Number.NaN;
  return Date.parse(value);
};

export const isSlotEquivalent = ({
  slotTimeInIso,
  slotToCheckInIso,
}: {
  slotTimeInIso: string;
  slotToCheckInIso: string;
}): boolean => {
  // String comparison is faster than date comparison. So, compare string equality first
  if (slotTimeInIso === slotToCheckInIso) {
    return true;
  }

  const availableTime = parseSlotTime(slotTimeInIso);
  const selectedTime = parseSlotTime(slotToCheckInIso);
  // Leave malformed slots to server validation instead of disabling confirmation.
  if (Number.isNaN(availableTime) || Number.isNaN(selectedTime)) return true;

  // Short slots can include stray seconds. Compare UTC minutes so offsets still count.
  return Math.floor(availableTime / 60_000) === Math.floor(selectedTime / 60_000);
};
