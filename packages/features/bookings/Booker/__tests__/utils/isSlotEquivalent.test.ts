import { describe, expect, it } from "vitest";
import { isSlotEquivalent } from "../../utils/isSlotEquivalent";

describe("isSlotEquivalent", () => {
  it("should return true for exactly matching slots", () => {
    const slotTimeInIso = "2024-02-08T10:30:00.000Z";
    const slotToCheckInIso = "2024-02-08T10:30:00.000Z";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(true);
  });

  it("should return true when only seconds differ", () => {
    const slotTimeInIso = "2024-02-08T10:30:00.000Z";
    const slotToCheckInIso = "2024-02-08T10:30:45.000Z";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(true);
  });

  it("matches the same UTC minute across offsets even when seconds differ", () => {
    const slotTimeInIso = "2026-12-06T10:30:45Z";
    const slotToCheckInIso = "2026-12-06T16:00:00+05:30";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(true);
  });

  it("distinguishes the two occurrences of a repeated minute when daylight saving time ends", () => {
    const slotTimeInIso = "2026-11-01T01:30:00-04:00";
    const slotToCheckInIso = "2026-11-01T01:30:00-05:00";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(false);
  });

  it("keeps the permissive fallback for an unparseable ISO-shaped timestamp", () => {
    const slotTimeInIso = "2026-12-06T10:30:00Z";
    const slotToCheckInIso = "2026-12-06T25:30:00Z";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(true);
  });

  it("distinguishes adjacent UTC minutes one second apart across offsets", () => {
    const slotTimeInIso = "2026-12-06T10:30:59Z";
    const slotToCheckInIso = "2026-12-06T16:01:00+05:30";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(false);
  });

  it("should return false for different minutes", () => {
    const slotTimeInIso = "2024-02-08T10:30:00.000Z";
    const slotToCheckInIso = "2024-02-08T10:31:00.000Z";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(false);
  });

  it("should return false for different hours", () => {
    const slotTimeInIso = "2024-02-08T10:30:00.000Z";
    const slotToCheckInIso = "2024-02-08T11:30:00.000Z";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(false);
  });

  it("should return false for different dates", () => {
    const slotTimeInIso = "2024-02-08T10:30:00.000Z";
    const slotToCheckInIso = "2024-02-09T10:30:00.000Z";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(false);
  });

  it("should return true for invalid ISO string formats", () => {
    const slotTimeInIso = "2024-2-8T10:30:00.000Z";
    const slotToCheckInIso = "2024-02-08T10:30:00.000Z";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(true);
  });

  it("should return true when both inputs are invalid", () => {
    const slotTimeInIso = "invalid-date-1";
    const slotToCheckInIso = "invalid-date-2";
    expect(isSlotEquivalent({ slotTimeInIso, slotToCheckInIso })).toBe(true);
  });
});
