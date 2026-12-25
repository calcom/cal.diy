import type { MembershipService } from "@calcom/features/membership/services/membershipService";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HashedLinkRepository } from "../../repository/HashedLinkRepository";
import { HashedLinkService } from "../HashedLinkService";

const findLinkWithValidationData = vi.fn();

const makeService = () =>
  new HashedLinkService({
    hashedLinkRepository: { findLinkWithValidationData } as unknown as HashedLinkRepository,
    membershipService: {} as MembershipService,
  });

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  expiresAt: null,
  maxUsageCount: 1,
  usageCount: 0,
  eventType: { slug: "intro", userId: 1, teamId: null, owner: { timeZone: "UTC" } },
  ...overrides,
});

describe("HashedLinkService.getEndReason", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00.000Z"));
    findLinkWithValidationData.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns null for an unknown link", async () => {
    findLinkWithValidationData.mockResolvedValue(null);
    expect(await makeService().getEndReason("nope", "intro")).toBeNull();
  });

  it("returns null without querying for an empty id or slug", async () => {
    expect(await makeService().getEndReason("", "intro")).toBeNull();
    expect(await makeService().getEndReason("abc", "")).toBeNull();
    expect(findLinkWithValidationData).not.toHaveBeenCalled();
  });

  it("matches a stored slug with a trailing dash to the route's slugified slug", async () => {
    findLinkWithValidationData.mockResolvedValue(
      row({
        usageCount: 1,
        eventType: { slug: "intro-", userId: 1, teamId: null, owner: { timeZone: "UTC" } },
      })
    );
    expect(await makeService().getEndReason("abc", "intro")).toBe("used");
  });

  it("matches a stored slug that slugify changes more than once", async () => {
    findLinkWithValidationData.mockResolvedValue(
      row({
        usageCount: 1,
        eventType: { slug: "intro-.-", userId: 1, teamId: null, owner: { timeZone: "UTC" } },
      })
    );
    // the route turns /d/abc/intro-.- into "intro-"
    expect(await makeService().getEndReason("abc", "intro-")).toBe("used");
  });

  it("returns null when the slug is not the link's event", async () => {
    findLinkWithValidationData.mockResolvedValue(row({ usageCount: 1 }));
    expect(await makeService().getEndReason("abc", "other-event")).toBeNull();
  });

  it("returns null for a link that can still be used", async () => {
    findLinkWithValidationData.mockResolvedValue(row());
    expect(await makeService().getEndReason("abc", "intro")).toBeNull();
  });

  it("returns 'expired' for a link past its date", async () => {
    findLinkWithValidationData.mockResolvedValue(
      row({ expiresAt: new Date("2026-06-01T00:00:00.000Z"), maxUsageCount: null })
    );
    expect(await makeService().getEndReason("abc", "intro")).toBe("expired");
  });

  it("returns 'used' for a link whose limit is spent", async () => {
    findLinkWithValidationData.mockResolvedValue(row({ usageCount: 1 }));
    expect(await makeService().getEndReason("abc", "intro")).toBe("used");
  });
});
