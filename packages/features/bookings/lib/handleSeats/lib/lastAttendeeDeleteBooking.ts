import { getCalendar } from "@calcom/app-store/_utils/getCalendar";
import {
  getAllDelegationCredentialsForUserIncludeServiceAccountKey,
  getDelegationCredentialOrFindRegularCredential,
} from "@calcom/app-store/delegationCredential";
import { deleteMeeting } from "@calcom/features/conferencing/lib/videoClient";
import logger from "@calcom/lib/logger";
import { safeStringify } from "@calcom/lib/safeStringify";
import prisma from "@calcom/prisma";
import type { Attendee } from "@calcom/prisma/client";
import { BookingStatus } from "@calcom/prisma/enums";
import type { CalendarEvent } from "@calcom/types/Calendar";
import type { OriginalRescheduledBooking } from "../../handleNewBooking/originalRescheduledBookingUtils";

/* Check if the original booking has no more attendees, if so delete the booking
  and any calendar or video integrations */
const lastAttendeeDeleteBooking = async (
  originalRescheduledBooking: OriginalRescheduledBooking,
  filteredAttendees: Partial<Attendee>[] | undefined,
  originalBookingEvt?: CalendarEvent
) => {
  let deletedReferences = false;
  const bookingUser = originalRescheduledBooking?.user;
  const delegationCredentials = bookingUser
    ? // We fetch delegation credentials with ServiceAccount key as CalendarService instance created later in the flow needs it
      await getAllDelegationCredentialsForUserIncludeServiceAccountKey({
        user: { email: bookingUser.email, id: bookingUser.id },
      })
    : [];
  if ((!filteredAttendees || filteredAttendees.length === 0) && originalRescheduledBooking) {
    const log = logger.getSubLogger({
      prefix: [`[lastAttendeeDeleteBooking]: bookingId ${originalRescheduledBooking.id}`],
    });
    const integrationsToDelete: Promise<unknown>[] = [];

    for (const reference of originalRescheduledBooking.references) {
      if (!reference.credentialId && !reference.delegationCredentialId) {
        continue;
      }

      // Resolve credentials and invoke each provider cleanup inside its own task so one
      // failing integration cannot prevent sibling cleanups or booking cancellation.
      integrationsToDelete.push(
        (async () => {
          const credential = await getDelegationCredentialOrFindRegularCredential({
            id: {
              credentialId: reference.credentialId,
              delegationCredentialId: reference.delegationCredentialId,
            },
            delegationCredentials,
          });

          if (!credential) {
            return;
          }

          if (reference.type.includes("_video")) {
            await deleteMeeting(credential, reference.uid);
          }
          if (reference.type.includes("_calendar") && originalBookingEvt) {
            const calendar = await getCalendar(credential, "booking");
            if (calendar) {
              await calendar.deleteEvent(reference.uid, originalBookingEvt, reference.externalCalendarId);
            }
          }
        })()
      );
    }

    const results = await Promise.allSettled(integrationsToDelete);
    for (const result of results) {
      if (result.status === "rejected") {
        log.warn(
          "Error deleting calendar event or video meeting for booking",
          safeStringify({ error: result.reason })
        );
      }
    }

    await prisma.booking.update({
      where: {
        id: originalRescheduledBooking.id,
      },
      data: {
        status: BookingStatus.CANCELLED,
      },
    });
    deletedReferences = true;
  }
  return deletedReferences;
};

export default lastAttendeeDeleteBooking;
