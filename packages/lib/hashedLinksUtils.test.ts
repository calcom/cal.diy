import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorCode } from "./errorCodes";
import {
  getLinkExpiresAt,
  getLinkExpiryDay,
  isLinkExpired,
  validateHashedLinkData,
} from "./hashedLinksUtils";

const december5 = new Date(2026, 11, 5);

describe("getLinkExpiresAt", () => {
  it.each([
    ["America/Los_Angeles", "2026-12-06T07:59:59.999Z"],
    ["Asia/Tokyo", "2026-12-05T14:59:59.999Z"],
    ["Asia/Kolkata", "2026-12-05T18:29:59.999Z"],
    ["UTC", "2026-12-05T23:59:59.999Z"],
  ])("ends the selected day in %s", (timeZone, expected) => {
    expect(getLinkExpiresAt(december5, timeZone).toISOString()).toBe(expected);
  });

  it("handles days when the clocks change", () => {
    expect(getLinkExpiresAt(new Date(2026, 2, 8), "America/New_York").toISOString()).toBe(
      "2026-03-09T03:59:59.999Z"
    );
    expect(getLinkExpiresAt(new Date(2026, 10, 1), "America/New_York").toISOString()).toBe(
      "2026-11-02T04:59:59.999Z"
    );
  });
});

describe("getLinkExpiryDay", () => {
  it.each([
    "America/Los_Angeles",
    "Asia/Tokyo",
    "Asia/Kolkata",
    "UTC",
  ])("returns the selected day for a host in %s", (timeZone) => {
    expect(getLinkExpiryDay(getLinkExpiresAt(december5, timeZone), timeZone)).toBe("2026-12-05");
  });

  it("accepts serialized dates", () => {
    expect(getLinkExpiryDay("2026-12-06T07:59:59.999Z", "America/Los_Angeles")).toBe("2026-12-05");
  });

  it("keeps the UTC day for links stored as end of day in UTC", () => {
    const storedInUtc = new Date("2026-12-05T23:59:59.999Z");

    expect(getLinkExpiryDay(storedInUtc, "Asia/Tokyo")).toBe("2026-12-05");
    expect(getLinkExpiryDay(storedInUtc, "America/Los_Angeles")).toBe("2026-12-05");
  });
});

describe("time-based expiry", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the link valid until the host's day is over", () => {
    const expiresAt = getLinkExpiresAt(december5, "America/Los_Angeles");

    vi.setSystemTime(new Date("2026-12-05T17:00:00-08:00"));
    expect(isLinkExpired({ expiresAt }, "America/Los_Angeles")).toBe(false);

    vi.setSystemTime(new Date("2026-12-05T23:59:59-08:00"));
    expect(isLinkExpired({ expiresAt }, "America/Los_Angeles")).toBe(false);

    vi.setSystemTime(new Date("2026-12-06T00:00:00-08:00"));
    expect(isLinkExpired({ expiresAt }, "America/Los_Angeles")).toBe(true);
  });

  it("expires the link once the selected day ends for hosts ahead of UTC", () => {
    const expiresAt = getLinkExpiresAt(december5, "Asia/Tokyo");

    vi.setSystemTime(new Date("2026-12-05T23:00:00+09:00"));
    expect(isLinkExpired({ expiresAt }, "Asia/Tokyo")).toBe(false);

    vi.setSystemTime(new Date("2026-12-06T08:00:00+09:00"));
    expect(isLinkExpired({ expiresAt }, "Asia/Tokyo")).toBe(true);
  });

  it("uses the event type owner's timezone when validating a booking", () => {
    const link = {
      id: 1,
      expiresAt: getLinkExpiresAt(december5, "America/Los_Angeles"),
      maxUsageCount: null,
      usageCount: 0,
      eventType: { userId: 1, owner: { timeZone: "America/Los_Angeles" } },
    };

    vi.setSystemTime(new Date("2026-12-05T20:00:00-08:00"));
    expect(() => validateHashedLinkData(link)).not.toThrow();

    vi.setSystemTime(new Date("2026-12-06T00:00:01-08:00"));
    expect(() => validateHashedLinkData(link)).toThrow(ErrorCode.PrivateLinkExpired);
  });
});
