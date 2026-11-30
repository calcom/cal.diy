import prisma from "@calcom/prisma";
import type { TrpcSessionUser } from "@calcom/trpc/server/types";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { updateProfileHandler } from "./updateProfile.handler";

const OLD_PRIMARY_EMAIL = "update-profile-old-primary@example.com";
const PROMOTED_EMAIL = "update-profile-promoted@example.com";

describe("updateProfileHandler - promoting a verified secondary email", () => {
  let userId: number;
  let promotedSecondaryEmailId: number;
  let eventTypeId: number;

  beforeEach(async () => {
    const user = await prisma.user.create({
      data: {
        email: OLD_PRIMARY_EMAIL,
        username: "update-profile-promote-test",
        emailVerified: new Date(),
      },
    });
    userId = user.id;

    const secondaryEmail = await prisma.secondaryEmail.create({
      data: { userId, email: PROMOTED_EMAIL, emailVerified: new Date() },
    });
    promotedSecondaryEmailId = secondaryEmail.id;

    const eventType = await prisma.eventType.create({
      data: {
        title: "Uses promoted email",
        slug: "update-profile-promote-test",
        length: 30,
        userId,
        secondaryEmailId: promotedSecondaryEmailId,
      },
    });
    eventTypeId = eventType.id;
  });

  afterEach(async () => {
    await prisma.eventType.deleteMany({ where: { userId } });
    await prisma.secondaryEmail.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  async function getSessionUser(): Promise<NonNullable<TrpcSessionUser>> {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return user as unknown as NonNullable<TrpcSessionUser>;
  }

  it("removes the old primary email when the user deleted it while promoting", async () => {
    await updateProfileHandler({
      ctx: { user: await getSessionUser() },
      input: {
        email: PROMOTED_EMAIL,
        secondaryEmails: [{ id: promotedSecondaryEmailId, email: OLD_PRIMARY_EMAIL, isDeleted: true }],
      },
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
    expect(user.email).toBe(PROMOTED_EMAIL);

    const secondaryEmails = await prisma.secondaryEmail.findMany({
      where: { userId },
      select: { email: true },
    });
    expect(secondaryEmails).toEqual([]);

    const eventType = await prisma.eventType.findUnique({
      where: { id: eventTypeId },
      select: { secondaryEmailId: true },
    });
    expect(eventType).toEqual({ secondaryEmailId: null });
  });

  it("removes the old primary email when the form also reports the promoted email as edited", async () => {
    // After a cancelled submit, removing the old primary row shifts the promoted email into its index,
    // so the form marks it as edited as well as sending its deletion.
    await updateProfileHandler({
      ctx: { user: await getSessionUser() },
      input: {
        email: PROMOTED_EMAIL,
        secondaryEmails: [
          { id: promotedSecondaryEmailId, email: PROMOTED_EMAIL, isDeleted: false },
          { id: promotedSecondaryEmailId, email: OLD_PRIMARY_EMAIL, isDeleted: true },
        ],
      },
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
    expect(user.email).toBe(PROMOTED_EMAIL);

    const secondaryEmails = await prisma.secondaryEmail.findMany({
      where: { userId },
      select: { email: true },
    });
    expect(secondaryEmails).toEqual([]);
  });

  it("keeps the old primary email as a secondary email without routing event types to it", async () => {
    await updateProfileHandler({
      ctx: { user: await getSessionUser() },
      input: { email: PROMOTED_EMAIL },
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
    expect(user.email).toBe(PROMOTED_EMAIL);

    const secondaryEmails = await prisma.secondaryEmail.findMany({
      where: { userId },
      select: { email: true },
    });
    expect(secondaryEmails).toEqual([{ email: OLD_PRIMARY_EMAIL }]);

    const eventType = await prisma.eventType.findUnique({
      where: { id: eventTypeId },
      select: { secondaryEmailId: true },
    });
    expect(eventType).toEqual({ secondaryEmailId: null });
  });

  it("keeps event types when a retry deletes the promoted email after the primary email was saved", async () => {
    // A failure after the user update leaves the new primary email saved, so the retry no longer
    // counts as an email change but still deletes the promoted record.
    await prisma.user.update({ where: { id: userId }, data: { email: PROMOTED_EMAIL } });

    await updateProfileHandler({
      ctx: { user: await getSessionUser() },
      input: {
        email: PROMOTED_EMAIL,
        secondaryEmails: [{ id: promotedSecondaryEmailId, email: OLD_PRIMARY_EMAIL, isDeleted: true }],
      },
    });

    const secondaryEmails = await prisma.secondaryEmail.findMany({ where: { userId } });
    expect(secondaryEmails).toEqual([]);

    const eventType = await prisma.eventType.findUnique({
      where: { id: eventTypeId },
      select: { secondaryEmailId: true },
    });
    expect(eventType).toEqual({ secondaryEmailId: null });
  });

  it("does not detach another user's event types when asked to delete their secondary email", async () => {
    const otherUser = await prisma.user.create({
      data: { email: "update-profile-other-user@example.com", username: "update-profile-other-user" },
    });
    const otherSecondaryEmail = await prisma.secondaryEmail.create({
      data: { userId: otherUser.id, email: "update-profile-other-secondary@example.com" },
    });
    const otherEventType = await prisma.eventType.create({
      data: {
        title: "Other user's event",
        slug: "update-profile-other-user",
        length: 30,
        userId: otherUser.id,
        secondaryEmailId: otherSecondaryEmail.id,
      },
    });

    try {
      await updateProfileHandler({
        ctx: { user: await getSessionUser() },
        input: {
          secondaryEmails: [
            { id: otherSecondaryEmail.id, email: otherSecondaryEmail.email, isDeleted: true },
          ],
        },
      });

      const eventType = await prisma.eventType.findUnique({
        where: { id: otherEventType.id },
        select: { secondaryEmailId: true },
      });
      expect(eventType).toEqual({ secondaryEmailId: otherSecondaryEmail.id });

      const ownEventType = await prisma.eventType.findUnique({
        where: { id: eventTypeId },
        select: { secondaryEmailId: true },
      });
      expect(ownEventType).toEqual({ secondaryEmailId: promotedSecondaryEmailId });
    } finally {
      await prisma.eventType.deleteMany({ where: { userId: otherUser.id } });
      await prisma.secondaryEmail.deleteMany({ where: { userId: otherUser.id } });
      await prisma.user.deleteMany({ where: { id: otherUser.id } });
    }
  });
});
