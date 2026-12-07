import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getHashedLinkEndReason, type HashedLinkData } from "./hashedLinksUtils";

const eventType = { userId: 1, owner: { timeZone: "UTC" } };

const link = (overrides: Partial<HashedLinkData> = {}): HashedLinkData => ({
  id: 1,
  expiresAt: null,
  maxUsageCount: 1,
  usageCount: 0,
  eventType,
  ...overrides,
});

describe("getHashedLinkEndReason", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns null for a link that is still valid", () => {
    expect(getHashedLinkEndReason(link())).toBeNull();
    expect(
      getHashedLinkEndReason(link({ expiresAt: new Date("2026-06-16T00:00:00.000Z"), maxUsageCount: null }))
    ).toBeNull();
  });

  it("returns 'expired' once the expiry date has passed", () => {
    expect(
      getHashedLinkEndReason(link({ expiresAt: new Date("2026-06-14T23:59:59.000Z"), maxUsageCount: null }))
    ).toBe("expired");
  });

  it("returns 'used' once the usage limit is reached", () => {
    expect(getHashedLinkEndReason(link({ maxUsageCount: 1, usageCount: 1 }))).toBe("used");
    expect(getHashedLinkEndReason(link({ maxUsageCount: 3, usageCount: 2 }))).toBeNull();
    expect(getHashedLinkEndReason(link({ maxUsageCount: 3, usageCount: 3 }))).toBe("used");
  });

  it("never treats a link without a usage limit as used", () => {
    expect(getHashedLinkEndReason(link({ maxUsageCount: null, usageCount: 50 }))).toBeNull();
    expect(getHashedLinkEndReason(link({ maxUsageCount: 0, usageCount: 50 }))).toBeNull();
  });

  it("reports 'expired' first when both apply, as validateHashedLinkData does", () => {
    expect(
      getHashedLinkEndReason(link({ expiresAt: new Date("2026-06-01T00:00:00.000Z"), usageCount: 1 }))
    ).toBe("expired");
  });
});
