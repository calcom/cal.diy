import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import dayjs from "@calcom/dayjs";

import type { EventTypeForTimezone } from "./hashedLinksUtils";
import {
  extractHostTimezone,
  filterActiveLinks,
  isLinkExpired,
  isTimeBasedExpired,
  isUsageBasedExpired,
  validateHashedLinkData,
} from "./hashedLinksUtils";

const NOW = new Date("2026-12-05T12:00:00.000Z");

const personalEventType = (timeZone: string): EventTypeForTimezone => ({
  userId: 1,
  owner: { timeZone },
});

describe("hashedLinksUtils", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("isTimeBasedExpired", () => {
    it("returns false when expiresAt is null", () => {
      expect(isTimeBasedExpired(null, personalEventType("America/Los_Angeles"))).toBe(false);
    });

    it("returns false while the expiry instant is in the future", () => {
      const expiresAt = new Date(NOW.valueOf() + 60_000);
      expect(isTimeBasedExpired(expiresAt, personalEventType("America/Los_Angeles"))).toBe(false);
    });

    it("returns true once the expiry instant has passed", () => {
      const expiresAt = new Date(NOW.valueOf() - 60_000);
      expect(isTimeBasedExpired(expiresAt, personalEventType("America/Los_Angeles"))).toBe(true);
    });

    it("treats expiresAt as an absolute instant regardless of the host timezone", () => {
      const expiresAt = new Date(NOW.valueOf() - 60_000);
      // The host timezone must not shift the comparison: the same stored
      // instant is expired (or not) for every host (see #30661).
      for (const timeZone of ["America/Los_Angeles", "UTC", "Asia/Tokyo", "Pacific/Auckland"]) {
        expect(isTimeBasedExpired(expiresAt, personalEventType(timeZone))).toBe(true);
      }
    });

    it("keeps a link stored as end of day in the host timezone alive until that local midnight", () => {
      // End of Dec 5 in Los Angeles is 07:59:59.999Z on Dec 6.
      const expiresAt = dayjs.tz("2026-12-05 23:59:59.999", "America/Los_Angeles").toDate();
      // At noon UTC on Dec 5 it is 4 AM in Los Angeles: still valid.
      expect(isTimeBasedExpired(expiresAt, personalEventType("America/Los_Angeles"))).toBe(false);

      // Just after local midnight it expires.
      vi.setSystemTime(new Date("2026-12-06T08:00:00.000Z"));
      expect(isTimeBasedExpired(expiresAt, personalEventType("America/Los_Angeles"))).toBe(true);
    });
  });

  describe("extractHostTimezone", () => {
    it("uses the owner timezone for personal event types", () => {
      expect(extractHostTimezone(personalEventType("Asia/Karachi"))).toBe("Asia/Karachi");
    });

    it("prefers the first host's timezone for team event types", () => {
      expect(
        extractHostTimezone({
          teamId: 7,
          hosts: [{ user: { timeZone: "Europe/Berlin" } }],
          team: { members: [{ user: { timeZone: "Asia/Tokyo" } }] },
        })
      ).toBe("Europe/Berlin");
    });

    it("falls back to the first team member's timezone when there are no hosts", () => {
      expect(
        extractHostTimezone({
          teamId: 7,
          hosts: [],
          team: { members: [{ user: { timeZone: "Asia/Tokyo" } }] },
        })
      ).toBe("Asia/Tokyo");
    });
  });

  describe("isUsageBasedExpired", () => {
    it("returns false when no usage limit is set", () => {
      expect(isUsageBasedExpired(5, null)).toBe(false);
      expect(isUsageBasedExpired(5, 0)).toBe(false);
    });

    it("returns true once the usage count reaches the limit", () => {
      expect(isUsageBasedExpired(0, 1)).toBe(false);
      expect(isUsageBasedExpired(1, 1)).toBe(true);
      expect(isUsageBasedExpired(2, 1)).toBe(true);
    });
  });

  describe("isLinkExpired", () => {
    it("checks time expiry when expiresAt is set", () => {
      expect(isLinkExpired({ expiresAt: new Date(NOW.valueOf() + 60_000) })).toBe(false);
      expect(isLinkExpired({ expiresAt: new Date(NOW.valueOf() - 60_000) })).toBe(true);
    });

    it("ignores the timezone argument for the comparison", () => {
      const expiresAt = new Date(NOW.valueOf() + 60_000);
      expect(isLinkExpired({ expiresAt }, "Pacific/Auckland")).toBe(false);
      expect(isLinkExpired({ expiresAt }, "America/Los_Angeles")).toBe(false);
    });

    it("falls back to usage expiry when expiresAt is not set", () => {
      expect(isLinkExpired({ usageCount: 1, maxUsageCount: 1 })).toBe(true);
      expect(isLinkExpired({ usageCount: 0, maxUsageCount: 1 })).toBe(false);
    });
  });

  describe("filterActiveLinks", () => {
    it("keeps only non-expired links", () => {
      const active = { expiresAt: new Date(NOW.valueOf() + 60_000) };
      const expired = { expiresAt: new Date(NOW.valueOf() - 60_000) };
      const usedUp = { expiresAt: null, maxUsageCount: 1, usageCount: 1 };
      expect(filterActiveLinks([active, expired, usedUp])).toEqual([active]);
    });
  });

  describe("validateHashedLinkData", () => {
    it("throws for an expired link and passes for a valid one", () => {
      const eventType = personalEventType("UTC");
      expect(() =>
        validateHashedLinkData({
          id: 1,
          expiresAt: new Date(NOW.valueOf() - 60_000),
          maxUsageCount: null,
          usageCount: 0,
          eventType,
        })
      ).toThrow();
      expect(() =>
        validateHashedLinkData({
          id: 1,
          expiresAt: new Date(NOW.valueOf() + 60_000),
          maxUsageCount: null,
          usageCount: 0,
          eventType,
        })
      ).not.toThrow();
    });
  });
});
