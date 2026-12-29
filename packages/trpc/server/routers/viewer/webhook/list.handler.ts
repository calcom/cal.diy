import { getWebhookFeature } from "@calcom/features/di/webhooks/containers/webhook";
import type { Webhook } from "@calcom/features/webhooks/lib/dto/types";
import { prisma } from "@calcom/prisma";
import { MembershipRole } from "@calcom/prisma/enums";
import type { TrpcSessionUser } from "@calcom/trpc/server/types";
import type { TListInputSchema } from "./list.schema";

type ListOptions = {
  ctx: {
    user: NonNullable<TrpcSessionUser>;
  };
  input: TListInputSchema;
};

export const listHandler = async ({ ctx, input }: ListOptions): Promise<Webhook[]> => {
  const { repository } = getWebhookFeature();

  const webhooks = await repository.listWebhooks({
    userId: ctx.user.id,
    appId: input?.appId,
    eventTypeId: input?.eventTypeId,
    eventTriggers: input?.eventTriggers,
  });

  if (!input?.eventTypeId) {
    return webhooks;
  }

  const teamIds = Array.from(
    new Set(webhooks.map((webhook) => webhook.teamId).filter((teamId): teamId is number => teamId !== null))
  );

  if (!teamIds.length) {
    return webhooks;
  }

  // Event-type webhooks can also carry a stored teamId, so only return rows
  // whose team the caller actually manages.
  const memberships = await prisma.membership.findMany({
    where: {
      userId: ctx.user.id,
      teamId: { in: teamIds },
      accepted: true,
      role: { in: [MembershipRole.ADMIN, MembershipRole.OWNER] },
    },
    select: { teamId: true },
  });

  const managedTeamIds = new Set(memberships.map((membership) => membership.teamId));

  return webhooks.filter((webhook) => webhook.teamId === null || managedTeamIds.has(webhook.teamId));
};
