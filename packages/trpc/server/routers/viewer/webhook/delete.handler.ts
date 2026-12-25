import { updateTriggerForExistingBookings } from "@calcom/features/webhooks/lib/scheduleTrigger";
import { prisma } from "@calcom/prisma";
import type { TrpcSessionUser } from "@calcom/trpc/server/types";

import type { TDeleteInputSchema } from "./delete.schema";

type DeleteOptions = {
  ctx: {
    user: NonNullable<TrpcSessionUser>;
  };
  input: TDeleteInputSchema;
};

export const deleteHandler = async ({ input }: DeleteOptions): Promise<{ id: string }> => {
  const { id } = input;

  // Ownership is enforced by `createWebhookProcedure` using the stored webhook
  // scope. Re-deriving ownership filters here would silently skip deletion of
  // event-type team webhooks, which have both userId and teamId set to null.
  const webhookToDelete = await prisma.webhook.findFirst({
    where: { id },
  });

  if (webhookToDelete) {
    await prisma.webhook.delete({
      where: {
        id: webhookToDelete.id,
      },
    });

    await updateTriggerForExistingBookings(webhookToDelete, webhookToDelete.eventTriggers, []);
  }

  return {
    id,
  };
};
