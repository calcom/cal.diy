import { describe, expect, it } from "vitest";
import { getLockedTimezone } from "./getLockedTimezone";

describe("getLockedTimezone", () => {
  it("uses the locked zone on a locked page", () => {
    expect(
      getLockedTimezone({
        lockTimeZoneToggleOnBookingPage: true,
        lockedTimeZone: "Asia/Tokyo",
        schedule: { timeZone: "America/New_York" },
      })
    ).toBe("Asia/Tokyo");
  });

  it("falls back to the schedule zone on a locked page without a locked zone", () => {
    expect(
      getLockedTimezone({
        lockTimeZoneToggleOnBookingPage: true,
        lockedTimeZone: null,
        schedule: { timeZone: "Asia/Kathmandu" },
      })
    ).toBe("Asia/Kathmandu");
  });

  it("returns null on an unlocked page", () => {
    expect(
      getLockedTimezone({
        lockTimeZoneToggleOnBookingPage: false,
        lockedTimeZone: "Asia/Tokyo",
        schedule: { timeZone: "Asia/Tokyo" },
      })
    ).toBeNull();
  });

  it("returns null when the event is not loaded yet", () => {
    expect(getLockedTimezone(undefined)).toBeNull();
    expect(getLockedTimezone(null)).toBeNull();
  });

  it("returns null on a locked page with no locked or schedule zone", () => {
    expect(
      getLockedTimezone({ lockTimeZoneToggleOnBookingPage: true, lockedTimeZone: null, schedule: null })
    ).toBeNull();
  });
});
