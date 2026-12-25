import { afterEach, describe, expect, it, vi } from "vitest";

import "@calcom/dayjs/locales";

import { getEndOfDayInTimezone, isLinkExpired, isTimeBasedExpired } from "./hashedLinksUtils";

describe("getEndOfDayInTimezone", () => {
  // Tests run with TZ=UTC, so new Date(2026, 11, 5) is 2026-12-05T00:00:00.000Z
  const selectedDate = new Date(2026, 11, 5);

  it("returns end of day in America/Los_Angeles as a UTC instant", () => {
    const result = getEndOfDayInTimezone(selectedDate, "America/Los_Angeles");
    // 2026-12-05 23:59:59.999 PST (UTC-8) == 2026-12-06T07:59:59.999Z
    expect(result.toISOString()).toBe("2026-12-06T07:59:59.999Z");
  });

  it("returns end of day in Asia/Tokyo as a UTC instant", () => {
    const result = getEndOfDayInTimezone(selectedDate, "Asia/Tokyo");
    // 2026-12-05 23:59:59.999 JST (UTC+9) == 2026-12-05T14:59:59.999Z
    expect(result.toISOString()).toBe("2026-12-05T14:59:59.999Z");
  });

  it("falls back to the guessed timezone when none is provided", () => {
    const result = getEndOfDayInTimezone(selectedDate);
    expect(result).toBeInstanceOf(Date);
    expect(result.getTime()).toBeGreaterThan(selectedDate.getTime());
    expect(result.getTime()).toBeLessThan(selectedDate.getTime() + 48 * 60 * 60 * 1000);
  });
});

describe("isLinkExpired", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("compares the stored instant, not the wall-clock date in the given timezone", () => {
    // Expiry instant: end of Dec 5 in Los Angeles == 2026-12-06T07:59:59.999Z
    const expiresAt = new Date("2026-12-06T07:59:59.999Z");

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T07:00:00.000Z"));
    expect(isLinkExpired({ expiresAt }, "America/Los_Angeles")).toBe(false);

    vi.setSystemTime(new Date("2026-12-06T08:00:00.000Z"));
    expect(isLinkExpired({ expiresAt }, "America/Los_Angeles")).toBe(true);
  });
});

describe("isTimeBasedExpired", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("expires at the stored instant regardless of the host timezone on the event type", () => {
    const expiresAt = new Date("2026-12-06T07:59:59.999Z");
    const eventType = { owner: { timeZone: "America/Los_Angeles" } };

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T07:00:00.000Z"));
    expect(isTimeBasedExpired(expiresAt, eventType)).toBe(false);

    vi.setSystemTime(new Date("2026-12-06T08:00:00.000Z"));
    expect(isTimeBasedExpired(expiresAt, eventType)).toBe(true);
  });
});
