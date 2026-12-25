import { beforeEach, describe, expect, it, vi } from "vitest";

import prisma from "@calcom/prisma";

import { getSelectedCalendarCredentialIds, renewSelectedCalendarCredentialId } from "./connectedCalendar";

vi.mock("@calcom/prisma", () => ({
  default: {
    selectedCalendar: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    credential: {
      findMany: vi.fn(),
    },
  },
}));

const whereUnique = {
  userId: 1,
  integration: "google_calendar",
  externalId: "primary@example.com",
};

const findMany = vi.mocked(prisma.selectedCalendar.findMany);
const updateMany = vi.mocked(prisma.selectedCalendar.updateMany);
const findCredentials = vi.mocked(prisma.credential.findMany);

describe("getSelectedCalendarCredentialIds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns displaced credential IDs bound to accessible calendar selections", async () => {
    findMany.mockResolvedValue([
      { credentialId: 10 },
      { credentialId: 10 },
      { credentialId: 20 },
      { credentialId: null },
    ] as never);

    await expect(
      getSelectedCalendarCredentialIds(
        {
          userId: 1,
          integration: "google_calendar",
          externalIds: ["primary@example.com", "secondary@group.calendar.google.com"],
        },
        20
      )
    ).resolves.toEqual([10]);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        userId: 1,
        integration: "google_calendar",
        externalId: { in: ["primary@example.com", "secondary@group.calendar.google.com"] },
        delegationCredentialId: null,
        credentialId: { not: null },
      },
      select: { credentialId: true },
    });
  });
});

describe("renewSelectedCalendarCredentialId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 } as never);
    findCredentials.mockResolvedValue([{ id: 10 }] as never);
  });

  it("only renews orphaned selections by default", async () => {
    findMany.mockResolvedValue([{ id: "orphaned", credentialId: null }] as never);

    await expect(renewSelectedCalendarCredentialId(whereUnique, 20)).resolves.toBe(true);

    expect(findMany).toHaveBeenCalledWith({
      where: { ...whereUnique, credentialId: null },
      select: { id: true, credentialId: true },
    });
    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["orphaned"] }, credentialId: null },
      data: { credentialId: 20 },
    });
  });

  it("migrates event-type and secondary selections bound to the displaced credential", async () => {
    findMany.mockResolvedValue([
      { id: "event-type-primary", credentialId: 10 },
      { id: "legacy-primary", credentialId: null },
    ] as never);

    await expect(
      renewSelectedCalendarCredentialId(whereUnique, 20, {
        migrateBoundSelections: true,
        displacedCredentialIds: [10],
        accessibleExternalIds: [
          "primary@example.com",
          "secondary@group.calendar.google.com",
          "shared@example.com",
        ],
      })
    ).resolves.toBe(true);

    expect(findMany).toHaveBeenCalledWith({
      where: {
        ...whereUnique,
        delegationCredentialId: null,
        OR: [{ credentialId: null }, { credentialId: { not: 20 } }],
      },
      select: { id: true, credentialId: true },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["event-type-primary"] }, credentialId: 10 },
      data: { credentialId: 20 },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["legacy-primary"] }, credentialId: null },
      data: { credentialId: 20 },
    });
    // Secondary selections are scoped to calendars accessible to the
    // reconnected account, including shared ones, and delegation
    // selections are left alone.
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        userId: 1,
        integration: "google_calendar",
        delegationCredentialId: null,
        credentialId: { in: [10] },
        externalId: {
          in: ["primary@example.com", "secondary@group.calendar.google.com", "shared@example.com"],
        },
      },
      data: { credentialId: 20 },
    });
  });

  it("migrates secondary selections when only the displaced credential ID is known", async () => {
    findMany.mockResolvedValue([] as never);

    await expect(
      renewSelectedCalendarCredentialId(whereUnique, 20, {
        migrateBoundSelections: true,
        displacedCredentialIds: [10],
      })
    ).resolves.toBe(true);

    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        userId: 1,
        integration: "google_calendar",
        delegationCredentialId: null,
        credentialId: { in: [10] },
      },
      data: { credentialId: 20 },
    });
  });

  it("only migrates displaced credentials marked invalid", async () => {
    findMany.mockResolvedValue([{ id: "event-type-primary", credentialId: 10 }] as never);

    await expect(
      renewSelectedCalendarCredentialId(whereUnique, 20, {
        migrateBoundSelections: true,
        displacedCredentialIds: [10],
      })
    ).resolves.toBe(true);

    expect(findCredentials).toHaveBeenCalledWith({
      where: { id: { in: [10] }, userId: 1, OR: [{ invalid: true }] },
      select: { id: true },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["event-type-primary"] }, credentialId: 10 },
      data: { credentialId: 20 },
    });
  });

  it("does not migrate selections bound to a still-valid credential", async () => {
    findMany.mockResolvedValue([{ id: "shared-primary", credentialId: 10 }] as never);
    findCredentials.mockResolvedValue([] as never);

    await expect(
      renewSelectedCalendarCredentialId(whereUnique, 20, {
        migrateBoundSelections: true,
        displacedCredentialIds: [99],
      })
    ).resolves.toBe(false);

    expect(updateMany).not.toHaveBeenCalled();
  });

  it("migrates a still-valid displaced credential verified as the same account", async () => {
    findMany.mockResolvedValue([{ id: "event-type-primary", credentialId: 10 }] as never);

    await expect(
      renewSelectedCalendarCredentialId(whereUnique, 20, {
        migrateBoundSelections: true,
        displacedCredentialIds: [10],
        verifiedAccountIdentity: { keyField: "google_account_id", value: "account-1" },
      })
    ).resolves.toBe(true);

    // Identity is matched in the query without selecting the credential key.
    expect(findCredentials).toHaveBeenCalledWith({
      where: {
        id: { in: [10] },
        userId: 1,
        OR: [{ invalid: true }, { key: { path: ["google_account_id"], equals: "account-1" } }],
      },
      select: { id: true },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["event-type-primary"] }, credentialId: 10 },
      data: { credentialId: 20 },
    });
  });

  it("reports primary renewal separately from secondary migration", async () => {
    findMany.mockResolvedValue([{ id: "shared-primary", credentialId: 99 }] as never);
    findCredentials.mockResolvedValue([{ id: 10 }] as never);

    await expect(
      renewSelectedCalendarCredentialId(whereUnique, 20, {
        migrateBoundSelections: true,
        displacedCredentialIds: [10],
        primaryRenewalRequired: true,
      })
    ).resolves.toBe(false);

    // The displaced credential's secondary selections still migrated.
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        userId: 1,
        integration: "google_calendar",
        delegationCredentialId: null,
        credentialId: { in: [10] },
      },
      data: { credentialId: 20 },
    });
  });

  it("returns false when a conditional renewal binds nothing", async () => {
    findMany.mockResolvedValue([{ id: "orphaned", credentialId: null }] as never);
    updateMany.mockResolvedValue({ count: 0 } as never);

    await expect(renewSelectedCalendarCredentialId(whereUnique, 20)).resolves.toBe(false);
  });

  it("returns false when there is nothing to renew", async () => {
    findMany.mockResolvedValue([] as never);

    await expect(
      renewSelectedCalendarCredentialId(whereUnique, 20, { migrateBoundSelections: true })
    ).resolves.toBe(false);
    expect(updateMany).not.toHaveBeenCalled();
  });
});
