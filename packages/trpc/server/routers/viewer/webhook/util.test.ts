import { getUserSession } from "@calcom/features/auth/lib/userFromSessionUtils";
import prisma from "@calcom/prisma";
import { MembershipRole } from "@calcom/prisma/enums";
import type { TrpcSessionUser } from "@calcom/trpc/server/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { webhookRouter } from "./_router";
import { deleteHandler } from "./delete.handler";
import { listHandler } from "./list.handler";
import { assertWebhookManagementPermission } from "./util";

const { listWebhooksMock } = vi.hoisted(() => ({
  listWebhooksMock: vi.fn(),
}));

vi.mock("@calcom/prisma", () => {
  const mockObj = {
    webhook: { findUnique: vi.fn(), findFirst: vi.fn(), delete: vi.fn() },
    eventType: { findUnique: vi.fn() },
    membership: { findUnique: vi.fn(), findMany: vi.fn() },
  };
  return {
    default: mockObj,
    prisma: mockObj,
  };
});

vi.mock("@calcom/features/di/webhooks/containers/webhook", () => ({
  getWebhookFeature: () => ({
    repository: {
      listWebhooks: listWebhooksMock,
    },
  }),
}));

vi.mock("@calcom/features/webhooks/lib/scheduleTrigger", () => ({
  updateTriggerForExistingBookings: vi.fn(),
  deleteWebhookScheduledTriggers: vi.fn(),
  cancelNoShowTasksForBooking: vi.fn(),
}));

vi.mock("@calcom/features/auth/lib/userFromSessionUtils", () => ({
  getUserSession: vi.fn(),
}));

const adminUser = { id: 1, role: "ADMIN" };
const regularUser = { id: 2, role: "USER" };

type CallerMembership = { role: MembershipRole; accepted: boolean };

// `${userId}:${teamId}` -> membership for that user in that team.
const callerMemberships: Map<string, CallerMembership> = new Map();

function membershipKey(userId: number, teamId: number): string {
  return `${userId}:${teamId}`;
}

function mockWebhookLookup(webhook: unknown): void {
  vi.mocked(prisma.webhook.findUnique).mockResolvedValueOnce(webhook as never);
}

function mockEventTypeLookup(eventType: unknown): void {
  vi.mocked(prisma.eventType.findUnique).mockResolvedValueOnce(eventType as never);
}

function mockMembershipLookup(
  teamId: number,
  role: MembershipRole | null,
  accepted: boolean = true,
  userId: number = regularUser.id
): void {
  if (role) {
    callerMemberships.set(membershipKey(userId, teamId), { role, accepted });
  } else {
    callerMemberships.delete(membershipKey(userId, teamId));
  }
  vi.mocked(prisma.membership.findUnique).mockImplementation(
    ({ where }: { where: { userId_teamId: { userId: number; teamId: number } } }) => {
      const membership = callerMemberships.get(
        membershipKey(where.userId_teamId.userId, where.userId_teamId.teamId)
      );
      if (membership) {
        return Promise.resolve({ role: membership.role, accepted: membership.accepted } as never);
      }
      return Promise.resolve(null as never);
    }
  );
}

describe("assertWebhookManagementPermission", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    callerMemberships.clear();
  });

  describe("personal webhooks", () => {
    it("allows the owner", async () => {
      mockWebhookLookup({ id: "w1", userId: 2, teamId: null, eventTypeId: null });

      await expect(assertWebhookManagementPermission(regularUser, { id: "w1" })).resolves.toBeUndefined();
    });

    it("rejects a non-owner", async () => {
      mockWebhookLookup({ id: "w1", userId: 2, teamId: null, eventTypeId: null });

      await expect(
        assertWebhookManagementPermission({ id: 3, role: "USER" }, { id: "w1" })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("rejects instance admins from managing someone else's personal webhook", async () => {
      mockWebhookLookup({ id: "w1", userId: 2, teamId: null, eventTypeId: null });

      await expect(assertWebhookManagementPermission(adminUser, { id: "w1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });
  });

  describe("team webhooks", () => {
    it("allows a team admin", async () => {
      mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
      mockMembershipLookup(10, MembershipRole.ADMIN);

      await expect(assertWebhookManagementPermission(regularUser, { id: "tw1" })).resolves.toBeUndefined();
    });

    it("allows a team owner", async () => {
      mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
      mockMembershipLookup(10, MembershipRole.OWNER);

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "tw1", teamId: 10 })
      ).resolves.toBeUndefined();
    });

    it("rejects a team member", async () => {
      mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
      mockMembershipLookup(10, MembershipRole.MEMBER);

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "tw1", teamId: 10 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("rejects a non-member", async () => {
      mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
      mockMembershipLookup(10, null);

      await expect(
        assertWebhookManagementPermission(adminUser, { id: "tw1", teamId: 10 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("rejects a pending team admin invitation", async () => {
      mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
      mockMembershipLookup(10, MembershipRole.ADMIN, false);

      await expect(assertWebhookManagementPermission(regularUser, { id: "tw1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("rejects a pending team owner invitation", async () => {
      mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
      mockMembershipLookup(10, MembershipRole.OWNER, false);

      await expect(assertWebhookManagementPermission(regularUser, { id: "tw1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });
  });

  describe("event-type webhooks", () => {
    it("allows a team admin of the event type's team", async () => {
      mockWebhookLookup({ id: "ew1", userId: null, teamId: null, eventTypeId: 55 });
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.ADMIN);

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "ew1", eventTypeId: 55 })
      ).resolves.toBeUndefined();
    });

    it("rejects a team member of the event type's team", async () => {
      mockWebhookLookup({ id: "ew1", userId: null, teamId: null, eventTypeId: 55 });
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.MEMBER);

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "ew1", eventTypeId: 55 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("rejects a pending team admin invitation on the event type's team", async () => {
      mockWebhookLookup({ id: "ew1", userId: null, teamId: null, eventTypeId: 55 });
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.ADMIN, false);

      await expect(assertWebhookManagementPermission(regularUser, { id: "ew1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("rejects editing another user's user-owned event type webhook", async () => {
      mockWebhookLookup({ id: "ew1", userId: null, teamId: null, eventTypeId: 55 });
      mockEventTypeLookup({ id: 55, userId: 9, teamId: null });

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "ew1", eventTypeId: 55 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });
  });

  describe("mixed-scope webhooks", () => {
    it("rejects a team admin who does not manage the event type's team", async () => {
      mockWebhookLookup({ id: "mw1", userId: null, teamId: 10, eventTypeId: 55 });
      mockEventTypeLookup({ id: 55, userId: null, teamId: 20 });
      mockMembershipLookup(10, MembershipRole.ADMIN);
      mockMembershipLookup(20, null);

      await expect(assertWebhookManagementPermission(regularUser, { id: "mw1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("allows a caller who manages both the stored team and the event type's team", async () => {
      mockWebhookLookup({ id: "mw1", userId: null, teamId: 10, eventTypeId: 55 });
      mockEventTypeLookup({ id: 55, userId: null, teamId: 20 });
      mockMembershipLookup(10, MembershipRole.ADMIN);
      mockMembershipLookup(20, MembershipRole.ADMIN);

      await expect(assertWebhookManagementPermission(regularUser, { id: "mw1" })).resolves.toBeUndefined();
    });

    it("rejects a caller who does not manage the stored team even when they own the event type", async () => {
      mockWebhookLookup({ id: "mw1", userId: null, teamId: 10, eventTypeId: 55 });
      mockEventTypeLookup({ id: 55, userId: regularUser.id, teamId: null });
      mockMembershipLookup(10, null);

      await expect(assertWebhookManagementPermission(regularUser, { id: "mw1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });
  });

  describe("webhook transfers", () => {
    it("rejects moving a team webhook to a destination team the caller does not manage", async () => {
      // Webhook belongs to team 10 (caller owns team 10), caller tries to move it to team 20 (not owned)
      mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
      mockMembershipLookup(10, MembershipRole.ADMIN); // caller owns team 10
      mockMembershipLookup(20, null); // caller does not own team 20

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "tw1", teamId: 20 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("allows moving a team webhook to a destination team the caller manages", async () => {
      // Webhook belongs to team 10, caller owns both team 10 and team 20
      mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
      mockMembershipLookup(10, MembershipRole.ADMIN); // caller owns team 10
      mockMembershipLookup(20, MembershipRole.ADMIN); // caller owns team 20 (destination)

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "tw1", teamId: 20 })
      ).resolves.toBeUndefined();
    });

    it("rejects moving another user's personal webhook into a team the caller manages", async () => {
      // The destination team check must not replace authorization of the stored scope.
      mockWebhookLookup({ id: "pw1", userId: 9, teamId: null, eventTypeId: null });
      mockMembershipLookup(20, MembershipRole.ADMIN);

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "pw1", teamId: 20 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("rejects moving an event-type webhook to a team the caller does not manage", async () => {
      mockWebhookLookup({ id: "ew1", userId: null, teamId: null, eventTypeId: 55 });
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.ADMIN);
      mockMembershipLookup(20, null);

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "ew1", teamId: 20 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("allows moving an event-type webhook to a team the caller manages", async () => {
      mockWebhookLookup({ id: "ew1", userId: null, teamId: null, eventTypeId: 55 });
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.ADMIN);
      mockMembershipLookup(20, MembershipRole.ADMIN);

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "ew1", teamId: 20 })
      ).resolves.toBeUndefined();
    });

    it("rejects moving a webhook to a team where the caller has a pending invitation", async () => {
      mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
      mockMembershipLookup(10, MembershipRole.ADMIN);
      mockMembershipLookup(20, MembershipRole.ADMIN, false);

      await expect(
        assertWebhookManagementPermission(regularUser, { id: "tw1", teamId: 20 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });
  });

  describe("creating against an event type or team", () => {
    it("rejects a team member creating a team webhook via teamId", async () => {
      mockMembershipLookup(10, MembershipRole.MEMBER);

      await expect(assertWebhookManagementPermission(regularUser, { teamId: 10 })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("allows a team admin creating a team webhook via teamId", async () => {
      mockMembershipLookup(10, MembershipRole.ADMIN);

      await expect(assertWebhookManagementPermission(regularUser, { teamId: 10 })).resolves.toBeUndefined();
    });

    it("rejects a pending team admin invitation creating a team webhook", async () => {
      mockMembershipLookup(10, MembershipRole.ADMIN, false);

      await expect(assertWebhookManagementPermission(regularUser, { teamId: 10 })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("rejects creating a webhook against a team event type the caller does not manage", async () => {
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.MEMBER);

      await expect(assertWebhookManagementPermission(regularUser, { eventTypeId: 55 })).rejects.toMatchObject(
        { code: "FORBIDDEN" }
      );
    });

    it("allows creating a webhook against a team event type the caller manages", async () => {
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.ADMIN);

      await expect(
        assertWebhookManagementPermission(regularUser, { eventTypeId: 55 })
      ).resolves.toBeUndefined();
    });

    it("rejects another user attaching to their event type", async () => {
      mockEventTypeLookup({ id: 55, userId: 9, teamId: null });

      await expect(assertWebhookManagementPermission(regularUser, { eventTypeId: 55 })).rejects.toMatchObject(
        { code: "FORBIDDEN" }
      );
    });

    it("allows attaching to the caller's own event type", async () => {
      mockEventTypeLookup({ id: 55, userId: 2, teamId: null });

      await expect(
        assertWebhookManagementPermission(regularUser, { eventTypeId: 55 })
      ).resolves.toBeUndefined();
    });

    it("rejects a supplied teamId the caller does not manage when the event type's team is managed", async () => {
      // Both scopes are persisted by the create handler, so both must be authorized.
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.ADMIN);
      mockMembershipLookup(20, null);

      await expect(
        assertWebhookManagementPermission(regularUser, { eventTypeId: 55, teamId: 20 })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("allows a supplied teamId the caller manages alongside a managed event type", async () => {
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.ADMIN);
      mockMembershipLookup(20, MembershipRole.ADMIN);

      await expect(
        assertWebhookManagementPermission(regularUser, { eventTypeId: 55, teamId: 20 })
      ).resolves.toBeUndefined();
    });

    it("allows supplying the event type's own team once", async () => {
      mockEventTypeLookup({ id: 55, userId: null, teamId: 10 });
      mockMembershipLookup(10, MembershipRole.ADMIN);

      await expect(
        assertWebhookManagementPermission(regularUser, { eventTypeId: 55, teamId: 10 })
      ).resolves.toBeUndefined();
    });
  });

  describe("platform webhooks", () => {
    it("rejects non-admins from platform webhooks", async () => {
      mockWebhookLookup({ id: "pw1", userId: null, teamId: null, eventTypeId: null, platform: true });

      await expect(assertWebhookManagementPermission(regularUser, { id: "pw1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("allows instance admins", async () => {
      mockWebhookLookup({ id: "pw1", userId: null, teamId: null, eventTypeId: null, platform: true });

      await expect(assertWebhookManagementPermission(adminUser, { id: "pw1" })).resolves.toBeUndefined();
    });

    it("rejects a team admin for a platform webhook that also has a teamId", async () => {
      mockWebhookLookup({ id: "pw2", userId: null, teamId: 10, eventTypeId: null, platform: true });
      mockMembershipLookup(10, MembershipRole.ADMIN);

      await expect(assertWebhookManagementPermission(regularUser, { id: "pw2" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("allows instance admins for a platform webhook with a teamId without team membership", async () => {
      mockWebhookLookup({ id: "pw2", userId: null, teamId: 10, eventTypeId: null, platform: true });
      mockMembershipLookup(10, null);

      await expect(assertWebhookManagementPermission(adminUser, { id: "pw2" })).resolves.toBeUndefined();
    });

    it("allows instance admins to move a platform webhook to a team they do not manage", async () => {
      mockWebhookLookup({ id: "pw2", userId: null, teamId: 10, eventTypeId: null, platform: true });
      mockMembershipLookup(20, null);

      await expect(
        assertWebhookManagementPermission(adminUser, { id: "pw2", teamId: 20 })
      ).resolves.toBeUndefined();
    });
  });

  it("throws NOT_FOUND when the webhook does not exist", async () => {
    mockWebhookLookup(null);

    await expect(assertWebhookManagementPermission(regularUser, { id: "missing" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("throws UNAUTHORIZED when the input eventTypeId does not match the webhook", async () => {
    mockWebhookLookup({ id: "w1", userId: 2, teamId: null, eventTypeId: 55 });

    await expect(
      assertWebhookManagementPermission(regularUser, { id: "w1", eventTypeId: 99 })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("deleteHandler", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    callerMemberships.clear();
  });

  const ctx = {
    user: {
      id: 1,
      role: "ADMIN",
    } as NonNullable<TrpcSessionUser>,
  };

  it("deletes an authorized team webhook by id", async () => {
    vi.mocked(prisma.webhook.findFirst).mockResolvedValueOnce({ id: "tw1", eventTriggers: [] } as never);
    vi.mocked(prisma.webhook.delete).mockResolvedValueOnce({} as never);

    await deleteHandler({ ctx, input: { id: "tw1", teamId: 10 } });

    expect(vi.mocked(prisma.webhook.findFirst)).toHaveBeenCalledWith({ where: { id: "tw1" } });
    expect(vi.mocked(prisma.webhook.delete)).toHaveBeenCalledWith({ where: { id: "tw1" } });
  });

  it("deletes an event-type team webhook when only the id is supplied", async () => {
    vi.mocked(prisma.webhook.findFirst).mockResolvedValueOnce({ id: "ew1", eventTriggers: [] } as never);
    vi.mocked(prisma.webhook.delete).mockResolvedValueOnce({} as never);

    await deleteHandler({ ctx, input: { id: "ew1" } });

    expect(vi.mocked(prisma.webhook.findFirst)).toHaveBeenCalledWith({ where: { id: "ew1" } });
    expect(vi.mocked(prisma.webhook.delete)).toHaveBeenCalledWith({ where: { id: "ew1" } });
  });

  it("does nothing when the webhook no longer exists", async () => {
    vi.mocked(prisma.webhook.findFirst).mockResolvedValueOnce(null);

    await deleteHandler({ ctx, input: { id: "tw1", teamId: 10 } });

    expect(vi.mocked(prisma.webhook.delete)).not.toHaveBeenCalled();
  });
});

describe("webhookRouter authorization", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    callerMemberships.clear();
  });

  function createCallerFor(user: { id: number; role: string }) {
    vi.mocked(getUserSession).mockResolvedValue({
      user,
      session: { user: { id: user.id } },
    } as never);
    return webhookRouter.createCaller({ user, session: { user: { id: user.id } } } as never);
  }

  it("rejects a team member deleting a team webhook through the router", async () => {
    mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
    mockMembershipLookup(10, MembershipRole.MEMBER, true, regularUser.id);

    const caller = createCallerFor(regularUser);

    await expect(caller.delete({ id: "tw1" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(prisma.webhook.delete).not.toHaveBeenCalled();
  });

  it("looks up membership for the authenticated user and deletes an authorized team webhook", async () => {
    mockWebhookLookup({ id: "tw1", userId: null, teamId: 10, eventTypeId: null });
    mockMembershipLookup(10, MembershipRole.ADMIN, true, regularUser.id);
    vi.mocked(prisma.webhook.findFirst).mockResolvedValueOnce({ id: "tw1", eventTriggers: [] } as never);
    vi.mocked(prisma.webhook.delete).mockResolvedValueOnce({} as never);

    const caller = createCallerFor(regularUser);

    await expect(caller.delete({ id: "tw1" })).resolves.toEqual({ id: "tw1" });
    expect(prisma.membership.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_teamId: { userId: regularUser.id, teamId: 10 } },
      })
    );
    expect(prisma.webhook.delete).toHaveBeenCalledWith({ where: { id: "tw1" } });
  });
});

describe("listHandler", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    callerMemberships.clear();
  });

  const ctx = {
    user: {
      id: regularUser.id,
      role: regularUser.role,
    } as unknown as NonNullable<TrpcSessionUser>,
  };

  it("filters event-type webhooks from teams the caller does not manage", async () => {
    listWebhooksMock.mockResolvedValueOnce([
      { id: "personal", teamId: null },
      { id: "managed", teamId: 10 },
      { id: "unmanaged", teamId: 20 },
    ]);
    vi.mocked(prisma.membership.findMany).mockResolvedValueOnce([{ teamId: 10 }] as never);

    const result = await listHandler({ ctx, input: { eventTypeId: 55 } });

    expect(prisma.membership.findMany).toHaveBeenCalledWith({
      where: {
        userId: regularUser.id,
        teamId: { in: [10, 20] },
        accepted: true,
        role: { in: [MembershipRole.ADMIN, MembershipRole.OWNER] },
      },
      select: { teamId: true },
    });
    expect(result.map((webhook) => webhook.id)).toEqual(["personal", "managed"]);
  });

  it("returns event-type webhooks from teams the caller manages", async () => {
    listWebhooksMock.mockResolvedValueOnce([
      { id: "team-a", teamId: 10 },
      { id: "team-b", teamId: 20 },
    ]);
    vi.mocked(prisma.membership.findMany).mockResolvedValueOnce([{ teamId: 10 }, { teamId: 20 }] as never);

    const result = await listHandler({ ctx, input: { eventTypeId: 55 } });

    expect(result.map((webhook) => webhook.id)).toEqual(["team-a", "team-b"]);
  });

  it("does not run team filtering when listing without an event type", async () => {
    listWebhooksMock.mockResolvedValueOnce([
      { id: "team-a", teamId: 10 },
      { id: "team-b", teamId: 20 },
    ]);

    const result = await listHandler({ ctx, input: { appId: "zapier" } });

    expect(prisma.membership.findMany).not.toHaveBeenCalled();
    expect(result.map((webhook) => webhook.id)).toEqual(["team-a", "team-b"]);
  });
});
