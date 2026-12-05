import { describe, expect, it } from "vitest";

import { hasUnsavedPrivateLinkChanges } from "./hashedLinksUtils";

describe("hasUnsavedPrivateLinkChanges", () => {
  it("returns true when the link has no persisted server record yet", () => {
    expect(
      hasUnsavedPrivateLinkChanges({ expiresAt: null, maxUsageCount: 1 }, undefined)
    ).toBe(true);
    expect(
      hasUnsavedPrivateLinkChanges({ expiresAt: null, maxUsageCount: 1 }, null)
    ).toBe(true);
  });

  it("returns true when a usage-based link is switched to a date-based expiration locally", () => {
    const expiry = new Date("2026-12-31T23:59:59.999Z");
    expect(
      hasUnsavedPrivateLinkChanges(
        { expiresAt: expiry, maxUsageCount: null },
        { expiresAt: null, maxUsageCount: 1 }
      )
    ).toBe(true);
  });

  it("returns true when the expiration date or maxUsageCount changes locally", () => {
    expect(
      hasUnsavedPrivateLinkChanges(
        { expiresAt: new Date("2026-12-31T23:59:59.999Z"), maxUsageCount: null },
        { expiresAt: new Date("2026-12-20T23:59:59.999Z"), maxUsageCount: null }
      )
    ).toBe(true);

    expect(
      hasUnsavedPrivateLinkChanges(
        { expiresAt: null, maxUsageCount: 5 },
        { expiresAt: null, maxUsageCount: 1 }
      )
    ).toBe(true);
  });

  it("returns false when local form state matches the persisted server record", () => {
    const iso = "2026-12-31T23:59:59.999Z";
    expect(
      hasUnsavedPrivateLinkChanges(
        { expiresAt: new Date(iso), maxUsageCount: null },
        { expiresAt: iso, maxUsageCount: null }
      )
    ).toBe(false);

    expect(
      hasUnsavedPrivateLinkChanges(
        { expiresAt: null, maxUsageCount: 1 },
        { expiresAt: null, maxUsageCount: 1 }
      )
    ).toBe(false);
  });
});
