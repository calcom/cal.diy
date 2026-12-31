/**
 * A reschedule request is a PENDING booking whose `fromReschedule` points at a booking that stays ACCEPTED until
 * the request is accepted.
 */
import { eventTypeAppMetadataOptionalSchema } from "@calcom/app-store/zod-utils";
import { sendRoundRobinCancelledEmailsAndSMS } from "@calcom/emails/email-manager";
import { BookingReferenceRepository } from "@calcom/features/bookingReference/repositories/BookingReferenceRepository";
import type { BookingRepository } from "@calcom/features/bookings/repositories/BookingRepository";
import {
  cancelNoShowTasksForBooking,
  deleteWebhookScheduledTriggers,
} from "@calcom/features/webhooks/lib/scheduleTrigger";
import { getTranslation } from "@calcom/i18n/server";
import logger from "@calcom/lib/logger";
import { safeStringify } from "@calcom/lib/safeStringify";
import prisma from "@calcom/prisma";
import { BookingStatus } from "@calcom/prisma/enums";
import type { CalendarEvent } from "@calcom/types/Calendar";

import EventManager from "./EventManager";
import type { EventType } from "./getAllCredentialsForUsersOnEvent/getAllCredentials";
import { getAllCredentialsIncludeServiceAccountKey } from "./getAllCredentialsForUsersOnEvent/getAllCredentials";
import { getOriginalRescheduledBooking } from "./handleNewBooking/originalRescheduledBookingUtils";

const log = logger.getSubLogger({ prefix: ["[rescheduleRequest]"] });

export type ConfirmedBooking = {
  id: number;
  uid: string;
  startTime: Date;
  endTime: Date;
  iCalUID: string | null;
  iCalSequence: number;
};

type RescheduleTarget =
  | { state: "confirmed"; booking: ConfirmedBooking }
  | { state: "outdated" }
  | { state: "none" };

/**
 * `outdated` means the meeting the request refers to was cancelled or moved elsewhere. `none` means there is
 * nothing left to replace, e.g. the host asked the attendee to pick a new time.
 */
export async function findRescheduleTarget({
  bookingRepository,
  requestUid,
  fromReschedule,
}: {
  bookingRepository: BookingRepository;
  requestUid: string;
  fromReschedule: string | null;
}): Promise<RescheduleTarget> {
  if (!fromReschedule) return { state: "none" };

  const previous = await bookingRepository.findRescheduleStateByUid(fromReschedule);
  if (!previous) return { state: "none" };
  if (previous.status === BookingStatus.ACCEPTED) return { state: "confirmed", booking: previous };
  if (previous.status === BookingStatus.CANCELLED && !previous.rescheduled) return { state: "outdated" };

  const successor = await bookingRepository.findAcceptedRescheduleSuccessor({
    fromReschedule: previous.uid,
    excludeUid: requestUid,
  });

  return successor ? { state: "outdated" } : { state: "none" };
}

/**
 * Removes what still points at the old time of a replaced booking. Failures are logged and not thrown, because
 * the replacement is already committed.
 */
export async function releaseReplacedBooking({
  replacedBookingUid,
  evt,
  eventType,
  emailsEnabled,
}: {
  replacedBookingUid: string;
  evt: CalendarEvent;
  eventType: EventType;
  emailsEnabled: boolean;
}) {
  try {
    const original = await getOriginalRescheduledBooking(replacedBookingUid);
    const results = await Promise.allSettled([
      deleteWebhookScheduledTriggers({ booking: original }),
      cancelNoShowTasksForBooking({ bookingUid: original.uid }),
    ]);
    const failures = results.filter((result) => result.status === "rejected");
    if (failures.length) {
      log.error("Error while cancelling scheduled triggers", safeStringify(failures.map((f) => f.reason)));
    }

    if (!original.user) return;

    const originalHost = {
      id: original.user.id,
      name: original.user.name || "",
      email: original.userPrimaryEmail || original.user.email,
      username: original.user.username || undefined,
      timeZone: original.user.timeZone,
      language: {
        translate: await getTranslation(original.user.locale ?? "en", "common"),
        locale: original.user.locale ?? "en",
      },
    };
    const originalEvt: CalendarEvent = {
      ...evt,
      uid: original.uid,
      title: original.title,
      startTime: original.startTime.toISOString(),
      endTime: original.endTime.toISOString(),
      location: original.location,
      // Lets the previous host's calendar app match the cancellation to the invite it already has
      iCalUID: original.iCalUID,
      iCalSequence: original.iCalSequence + 1,
      organizer: originalHost,
      destinationCalendar: original.destinationCalendar ? [original.destinationCalendar] : [],
    };

    const credentials = await getAllCredentialsIncludeServiceAccountKey(original.user, eventType);
    const eventManager = new EventManager(
      { ...original.user, credentials },
      eventTypeAppMetadataOptionalSchema.parse(eventType?.metadata?.apps)
    );
    // The new time may belong to a different host, so deletion has to use the original host's calendar
    await eventManager.cancelEvent(
      originalEvt,
      original.references.filter((reference) => !reference.deleted)
    );
    await new BookingReferenceRepository({ prismaClient: prisma }).updateManyByBookingId(original.id, {
      deleted: true,
    });

    if (emailsEnabled && original.user.id !== evt.organizer.id) {
      await sendRoundRobinCancelledEmailsAndSMS(
        originalEvt,
        [originalHost],
        eventType?.metadata ?? undefined
      );
    }
  } catch (error) {
    log.error(`Error releasing replaced booking ${replacedBookingUid}`, safeStringify(error));
  }
}
