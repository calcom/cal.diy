import { BookingStatus } from "@calcom/prisma/enums";

export const getBookingMetadataKey = ({
  status,
  rescheduled,
  requiresConfirmation,
  isRecurring,
}: {
  status: BookingStatus;
  rescheduled: boolean | null | undefined;
  requiresConfirmation: boolean;
  isRecurring: boolean;
}) => {
  const isCancelled = status === BookingStatus.CANCELLED || status === BookingStatus.REJECTED;
  const needsConfirmation = status === BookingStatus.PENDING && requiresConfirmation;
  const recurringSuffix = isRecurring ? "_recurring" : "";

  if (needsConfirmation && !isCancelled) {
    return `booking_submitted${recurringSuffix}`;
  }

  // Rescheduled original bookings are also marked CANCELLED, so check rescheduled first
  if (rescheduled) {
    return "your_event_has_been_rescheduled";
  }

  if (isCancelled) {
    return "event_cancelled";
  }

  return `booking_confirmed${recurringSuffix}`;
};
