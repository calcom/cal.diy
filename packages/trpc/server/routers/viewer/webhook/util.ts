import { prisma } from "@calcom/prisma";
import { MembershipRole } from "@calcom/prisma/enums";
import { TRPCError } from "@trpc/server";
import authedProcedure from "../../../procedures/authedProcedure";
import { webhookIdAndEventTypeIdSchema } from "./types";

type WebhookManagementInput = {
  id?: string;
  webhookId?: string;
  eventTypeId?: number;
  teamId?: number;
};

async function assertTeamManagementPermission(userId: number, teamId: number): Promise<void> {
  const membership = await prisma.membership.findUnique({
    where: {
      userId_teamId: {
        userId,
        teamId,
      },
    },
    select: { role: true, accepted: true },
  });

  if (
    !membership ||
    !membership.accepted ||
    (membership.role !== MembershipRole.ADMIN && membership.role !== MembershipRole.OWNER)
  ) {
    throw new TRPCError({ code: "FORBIDDEN", message: "You are not authorized to manage this webhook" });
  }
}

/**
 * Adds the team that owns an event type to the set of teams to authorize, or
 * requires the caller to own the event type when it has no team.
 */
async function collectEventTypeTeam(
  user: { id: number; role: string },
  eventTypeId: number,
  teamIdsToAuthorize: Set<number>
): Promise<void> {
  const eventType = await prisma.eventType.findUnique({
    where: { id: eventTypeId },
    select: { id: true, userId: true, teamId: true },
  });

  if (!eventType) {
    throw new TRPCError({ code: "NOT_FOUND" });
  }

  if (eventType.teamId) {
    teamIdsToAuthorize.add(eventType.teamId);
  } else if (eventType.userId !== user.id) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
}

/**
 * Resolves the scope a webhook operation may act on and throws unless the caller is
 * allowed to manage it. Exported for direct unit testing of the authorization logic.
 *
 * The webhook record itself is the source of truth for the scope, because callers send
 * only a webhook id in flows like edit and delete:
 * - team webhook or event-type-attached webhook on a team -> team membership admin/owner
 * - webhook on a user-owned event type or a personal webhook -> owner must be the caller
 * - platform webhook (no userId, no teamId, no eventTypeId) -> instance admins only
 *
 * When the input also carries a `teamId`, that destination is authorized in addition to
 * the stored scope, never instead of it, because edit persists `teamId` from the input.
 */
export async function assertWebhookManagementPermission(
  user: { id: number; role: string },
  input: WebhookManagementInput
): Promise<void> {
  const { id, webhookId, eventTypeId, teamId } = input;
  const lookupId = id || webhookId;
  const teamIdsToAuthorize = new Set<number>();

  if (lookupId) {
    const webhook = await prisma.webhook.findUnique({
      where: { id: lookupId },
      select: { id: true, userId: true, teamId: true, eventTypeId: true, platform: true },
    });

    if (!webhook) {
      throw new TRPCError({ code: "NOT_FOUND" });
    }

    if (eventTypeId && eventTypeId !== webhook.eventTypeId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    // Platform webhooks are instance-wide and admin-only. Instance admins can
    // manage them without being a member of any team the row references.
    if (webhook.platform) {
      if (user.role !== "ADMIN") {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
    } else {
      // Authorize the stored scope first. If a transfer only authorized the
      // destination team, a caller could edit or read someone else's webhook by
      // supplying a team they manage. A webhook can carry both a teamId and an
      // eventTypeId, so both scopes must be authorized rather than only the first.
      if (webhook.teamId) {
        teamIdsToAuthorize.add(webhook.teamId);
      }
      if (webhook.eventTypeId) {
        await collectEventTypeTeam(user, webhook.eventTypeId, teamIdsToAuthorize);
      } else if (!webhook.teamId) {
        if (webhook.userId === null) {
          if (user.role !== "ADMIN") {
            throw new TRPCError({ code: "FORBIDDEN" });
          }
        } else if (webhook.userId !== user.id) {
          throw new TRPCError({ code: "FORBIDDEN" });
        }
      }

      // Transfers must also be authorized for the destination team. Both checks
      // are kept so a caller cannot move a webhook into a team they do not manage.
      if (teamId !== undefined && teamId !== webhook.teamId) {
        teamIdsToAuthorize.add(teamId);
      }
    }
  } else {
    if (eventTypeId) {
      await collectEventTypeTeam(user, eventTypeId, teamIdsToAuthorize);
    }

    // Create accepts `eventTypeId` and `teamId` together, so authorize a supplied
    // team independently instead of letting one scope skip the other.
    if (teamId) {
      teamIdsToAuthorize.add(teamId);
    }
  }

  for (const teamIdToAuthorize of Array.from(teamIdsToAuthorize)) {
    await assertTeamManagementPermission(user.id, teamIdToAuthorize);
  }
}

export const createWebhookProcedure = () => {
  return authedProcedure.input(webhookIdAndEventTypeIdSchema.optional()).use(async ({ ctx, input, next }) => {
    if (!input) return next();

    await assertWebhookManagementPermission(ctx.user, input);

    return next();
  });
};

export const webhookProcedure = createWebhookProcedure();
