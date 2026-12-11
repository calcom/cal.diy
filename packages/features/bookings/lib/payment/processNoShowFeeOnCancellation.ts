import { eventTypeMetaDataSchemaWithTypedApps } from "@calcom/app-store/zod-utils";
import { MembershipRepository } from "@calcom/features/membership/repositories/MembershipRepository";
import logger from "@calcom/lib/logger";
import type { Payment } from "@calcom/prisma/client";
import { MembershipRole } from "@calcom/prisma/enums";

import { handleNoShowFee } from "./handleNoShowFee";
import { shouldChargeNoShowCancellationFee } from "./shouldChargeNoShowCancellationFee";

const log = logger.getSubLogger({ prefix: ["processNoShowFeeOnCancellation"] });

export function getCancellationFeePayment(
  booking: Parameters<typeof handleNoShowFee>[0]["booking"],
  payments: Payment[],
  cancelledAt?: Date
): Payment | undefined {
  const payment = payments.find((payment) => payment.paymentOption === "HOLD" && payment.success === false);
  if (!payment) {
    log.info(`No payment found to charge for booking ${booking.uid}`);
    return;
  }

  const eventTypeMetadata = eventTypeMetaDataSchemaWithTypedApps.parse(booking.eventType?.metadata ?? {});
  if (!shouldChargeNoShowCancellationFee({ booking, eventTypeMetadata, payment, cancelledAt })) {
    log.info(`Date is not valid for no-show fee to charge for booking ${booking.uid}`);
    return;
  }
  return payment;
}

export const processNoShowFeeOnCancellation = async ({
  booking,
  payments,
  cancelledByUserId,
  cancelledAt,
}: {
  booking: Parameters<typeof handleNoShowFee>[0]["booking"];
  payments: Payment[];
  cancelledByUserId?: number;
  cancelledAt?: Date;
}) => {
  // Skip no-show fee if the booking was cancelled by the organizer or team/org admin
  if (cancelledByUserId && booking.userId === cancelledByUserId) {
    log.info(
      `Booking ${booking.uid} was cancelled by the organizer (${cancelledByUserId}), skipping no-show fee`
    );
    return;
  }

  // Skip no-show fee if the booking was cancelled by a team/org admin
  if (cancelledByUserId && booking.eventType?.teamId) {
    const membershipRepository = new MembershipRepository();
    const membership = await membershipRepository.findUniqueByUserIdAndTeamId({
      userId: cancelledByUserId,
      teamId: booking.eventType.teamId,
    });

    if (
      membership &&
      (membership.role === MembershipRole.OWNER || membership.role === MembershipRole.ADMIN)
    ) {
      log.info(
        `Booking ${booking.uid} was cancelled by team admin/owner (${cancelledByUserId}), skipping no-show fee`
      );
      return;
    }
  }

  const paymentToCharge = getCancellationFeePayment(booking, payments, cancelledAt);
  if (!paymentToCharge) return;

  // Process charging the no show fee
  try {
    await handleNoShowFee({
      booking,
      payment: paymentToCharge,
    });
  } catch (error) {
    log.error(`Error charging no-show fee for booking ${booking.uid}`, error);
    throw new Error(`Failed to charge no-show fee with error ${error}`);
  }
};
