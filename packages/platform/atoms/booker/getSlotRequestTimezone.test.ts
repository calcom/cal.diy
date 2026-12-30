import { describe, expect, it } from "vitest";
import { getSlotRequestTimezone } from "./getSlotRequestTimezone";

describe("getSlotRequestTimezone", () => {
  it("uses the locked zone for slot grouping on locked pages", () => {
    expect(
      getSlotRequestTimezone(
        {
          lockTimeZoneToggleOnBookingPage: true,
          lockedTimeZone: "Asia/Kathmandu",
          schedule: { timeZone: "America/New_York" },
        },
        "Europe/London"
      )
    ).toBe("Asia/Kathmandu");
  });

  it("falls back to the schedule zone on locked pages without a locked zone", () => {
    expect(
      getSlotRequestTimezone(
        {
          lockTimeZoneToggleOnBookingPage: true,
          lockedTimeZone: null,
          schedule: { timeZone: "Asia/Kathmandu" },
        },
        "Europe/London"
      )
    ).toBe("Asia/Kathmandu");
  });

  it("keeps the preference zone on unlocked pages", () => {
    expect(
      getSlotRequestTimezone(
        {
          lockTimeZoneToggleOnBookingPage: false,
          lockedTimeZone: "Asia/Kathmandu",
          schedule: { timeZone: "Asia/Kathmandu" },
        },
        "Europe/London"
      )
    ).toBe("Europe/London");
  });

  it("keeps the preference zone when the event is not loaded yet", () => {
    expect(getSlotRequestTimezone(undefined, "Europe/London")).toBe("Europe/London");
  });
});
