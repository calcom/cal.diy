import { eventTypeAppMetadataOptionalSchema } from "@calcom/app-store/zod-utils";
import { sendScheduledEmailsAndSMS } from "@calcom/emails/email-manager";
import type { EventManagerUser } from "@calcom/features/bookings/lib/EventManager";
import EventManager from "@calcom/features/bookings/lib/EventManager";
import getWebhooks from "@calcom/features/webhooks/lib/getWebhooks";
import { scheduleTrigger } from "@calcom/features/webhooks/lib/scheduleTrigger";
import sendPayload from "@calcom/features/webhooks/lib/sendOrSchedulePayload";
import type { EventPayloadType, EventTypeInfo } from "@calcom/features/webhooks/lib/sendPayload";
import { getVideoCallUrlFromCalEvent } from "@calcom/lib/CalEventParser";
import { ErrorCode } from "@calcom/lib/errorCodes";
import { ErrorWithCode } from "@calcom/lib/errors";
import { isPrismaError } from "@calcom/lib/server/getServerErrorFromUnknown";
import { safeStringify } from "@calcom/lib/safeStringify";
import type { TraceContext } from "@calcom/lib/tracing";
import { distributedTracing } from "@calcom/lib/tracing/factory";
import type { PrismaClient } from "@calcom/prisma";
import type { Prisma } from "@calcom/prisma/client";
import type { SchedulingType } from "@calcom/prisma/enums";
import { BookingStatus, WebhookTriggerEvents } from "@calcom/prisma/enums";
import type { PlatformClientParams } from "@calcom/prisma/zod-utils";
import { EventTypeMetaDataSchema } from "@calcom/prisma/zod-utils";
import type { AdditionalInformation, CalendarEvent } from "@calcom/types/Calendar";
import { getCalEventResponses } from "./getCalEventResponses";
import { handleAppsStatus } from "./handleNewBooking/handleAppsStatus";
import { scheduleNoShowTriggers } from "./handleNewBooking/scheduleNoShowTriggers";

export async function handleConfirmation(args: {
  user: EventManagerUser & { username: string | null };
  evt: CalendarEvent;
  recurringEventId?: string;
  prisma: PrismaClient;
  bookingId: number;
  booking: {
    startTime: Date;
    id: number;
    uid: string;
    eventType: {
      currency: string;
      description: string | null;
      id: number;
      length: number;
      price: number;
      requiresConfirmation: boolean;
      metadata?: Prisma.JsonValue;
      title: string;
      team?: {
        parentId: number | null;
      } | null;
      teamId?: number | null;
      parentId?: number | null;
      parent?: {
        teamId: number | null;
      } | null;
    } | null;
    metadata?: Prisma.JsonValue;
    eventTypeId: number | null;
    smsReminderNumber: string | null;
    userId: number | null;
    location: string | null;
    status: BookingStatus;
  };
  paid?: boolean;
  /**
   * The status the booking must still have when it is marked ACCEPTED. The host's decision runs calendar
   * and video creation first, so an attendee can cancel in the meantime; with this set, that cancellation
   * wins. Payment confirmation leaves it unset because it marks the booking ACCEPTED before calling us.
   */
  requiredStatus?: BookingStatus;
  emailsEnabled?: boolean;
  platformClientParams?: PlatformClientParams;
  traceContext: TraceContext;
}) {
  const {
    user,
    evt,
    recurringEventId,
    prisma,
    bookingId,
    booking,
    paid,
    requiredStatus,
    emailsEnabled = true,
    platformClientParams,
    traceContext,
  } = args;
  const eventType = booking.eventType;
  const eventTypeMetadata = EventTypeMetaDataSchema.parse(eventType?.metadata || {});
  const apps = eventTypeAppMetadataOptionalSchema.parse(eventTypeMetadata?.apps);
  const eventManager = new EventManager(user, apps);
  const areCalendarEventsEnabled = platformClientParams?.areCalendarEventsEnabled ?? true;
  const scheduleResult = await eventManager.create(evt, { skipCalendarEvent: !areCalendarEventsEnabled });
  const results = scheduleResult.results;
  const metadata: AdditionalInformation = {};
  const spanContext = distributedTracing.createSpan(traceContext, "handle_confirmation");

  const tracingLogger = distributedTracing.getTracingLogger(spanContext);

  const allIntegrationsFailed = results.length > 0 && results.every((res) => !res.success);

  if (allIntegrationsFailed) {
    const error = {
      errorCode: "BookingCreatingMeetingFailed",
      message: "Booking failed",
    };

    tracingLogger.error(`Booking ${user.username} failed`, safeStringify({ error, results }));
    evt.appsStatus = handleAppsStatus(results, null, undefined);
  } else if (results.length) {
    // TODO: Handle created event metadata more elegantly
    metadata.hangoutLink = results[0].createdEvent?.hangoutLink;
    metadata.conferenceData = results[0].createdEvent?.conferenceData;
    metadata.entryPoints = results[0].createdEvent?.entryPoints;
  }

  let updatedBookings: {
    id: number;
    status: BookingStatus;
    description: string | null;
    location: string | null;
    attendees: {
      name: string;
      email: string;
      phoneNumber?: string | null;
    }[];
    startTime: Date;
    endTime: Date;
    uid: string;
    smsReminderNumber: string | null;
    cancellationReason?: string | null;
    metadata: Prisma.JsonValue | null;
    customInputs: Prisma.JsonValue;
    title: string;
    responses: Prisma.JsonValue;
    eventType: {
      bookingFields: Prisma.JsonValue | null;
      slug: string;
      schedulingType: SchedulingType | null;
      hosts: {
        user: {
          email: string;
          destinationCalendar?: {
            primaryEmail: string | null;
          } | null;
        };
      }[];
      owner: {
        hideBranding?: boolean | null;
      } | null;
    } | null;
  }[] = [];

  const videoCallUrl = metadata.hangoutLink ? metadata.hangoutLink : evt.videoCallData?.url || "";
  const meetingUrl = getVideoCallUrlFromCalEvent(evt) || videoCallUrl;

  const statusCondition = requiredStatus ? { status: requiredStatus } : {};

  // The booking left `requiredStatus` while calendar/video events were being created: remove those events
  // and stop, so nothing announces a confirmation that did not happen.
  const abandonConfirmation = async (): Promise<never> => {
    await eventManager.deleteEventsAndMeetings({
      event: evt,
      bookingReferences: scheduleResult.referencesToCreate,
      isBookingInRecurringSeries: Boolean(recurringEventId),
    });
    throw new ErrorWithCode(ErrorCode.BadRequest, "Booking is no longer awaiting confirmation");
  };

  const nullIfNoLongerMatching = (error: unknown): null => {
    if (isPrismaError(error) && error.code === "P2025") return null;
    throw error;
  };

  let acceptedBookings: {
    oldStatus: BookingStatus;
    uid: string;
  }[];
  if (recurringEventId) {
    // The booking to confirm is a recurring event and comes from /booking/recurring, proceeding to mark all related
    // bookings as confirmed. Prisma updateMany does not support relations, so doing this in two steps for now.
    const unconfirmedRecurringBookings = await prisma.booking.findMany({
      where: {
        recurringEventId,
        status: BookingStatus.PENDING,
      },
      orderBy: { startTime: "asc" },
    });

    const updateBookingsPromise = unconfirmedRecurringBookings.map((recurringBooking) =>
      prisma.booking
        .update({
          where: {
            id: recurringBooking.id,
            ...statusCondition,
          },
          data: {
            status: BookingStatus.ACCEPTED,
            references: {
              create: scheduleResult.referencesToCreate,
            },
            paid,
            metadata: {
              ...(typeof recurringBooking.metadata === "object" ? recurringBooking.metadata : {}),
              videoCallUrl: meetingUrl,
            },
          },
          select: {
            eventType: {
              select: {
                slug: true,
                bookingFields: true,
                schedulingType: true,
                hosts: {
                  select: {
                    user: {
                      select: {
                        email: true,
                        destinationCalendar: {
                          select: {
                            primaryEmail: true,
                          },
                        },
                      },
                    },
                  },
                },
                owner: {
                  select: {
                    hideBranding: true,
                  },
                },
              },
            },
            status: true,
            description: true,
            cancellationReason: true,
            attendees: true,
            responses: true,
            location: true,
            title: true,
            uid: true,
            startTime: true,
            metadata: true,
            endTime: true,
            smsReminderNumber: true,
            customInputs: true,
            id: true,
          },
        })
        .catch(nullIfNoLongerMatching)
    );

    // An occurrence cancelled in the meantime stays cancelled; the rest of the series is still accepted.
    const updatedBookingsResult = (await Promise.all(updateBookingsPromise)).filter(
      (updated) => updated !== null
    );
    if (!updatedBookingsResult.length) await abandonConfirmation();

    const acceptedUids = new Set(updatedBookingsResult.map((updated) => updated.uid));
    acceptedBookings = unconfirmedRecurringBookings
      .filter((recurringBooking) => acceptedUids.has(recurringBooking.uid))
      .map((recurringBooking) => ({ oldStatus: recurringBooking.status, uid: recurringBooking.uid }));
    updatedBookings = updatedBookings.concat(updatedBookingsResult);
  } else {
    // @NOTE: be careful with this as if any error occurs before this booking doesn't get confirmed
    // Should perform update on booking (confirm) -> then trigger the rest handlers
    const updatedBooking = await prisma.booking
      .update({
        where: {
          id: bookingId,
          ...statusCondition,
        },
        data: {
          status: BookingStatus.ACCEPTED,
          references: {
            create: scheduleResult.referencesToCreate,
          },
          metadata: {
            ...(typeof booking.metadata === "object" ? booking.metadata : {}),
            videoCallUrl: meetingUrl,
          },
        },
        select: {
          eventType: {
            select: {
              slug: true,
              bookingFields: true,
              schedulingType: true,
              owner: {
                select: {
                  hideBranding: true,
                },
              },
              hosts: {
                select: {
                  user: {
                    select: {
                      email: true,
                      destinationCalendar: {
                        select: {
                          primaryEmail: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          uid: true,
          status: true,
          startTime: true,
          responses: true,
          title: true,
          metadata: true,
          cancellationReason: true,
          endTime: true,
          smsReminderNumber: true,
          description: true,
          attendees: true,
          location: true,
          customInputs: true,
          id: true,
        },
      })
      .catch(nullIfNoLongerMatching);
    if (!updatedBooking) return abandonConfirmation();
    updatedBookings.push(updatedBooking);
    acceptedBookings = [
      {
        oldStatus: booking.status,
        uid: booking.uid,
      },
    ];
  }

  // In a recurring series the booking that was acted on may itself have been cancelled meanwhile, so emails,
  // no-show tasks and BOOKING_CREATED describe the earliest occurrence that was actually accepted.
  const announcedBooking = updatedBookings.find((updated) => updated.id === bookingId) ?? updatedBookings[0];
  let announcedEvt: CalendarEvent = evt;
  if (announcedBooking.id !== bookingId) {
    announcedEvt = {
      ...evt,
      uid: announcedBooking.uid,
      startTime: announcedBooking.startTime.toISOString(),
      endTime: announcedBooking.endTime.toISOString(),
    };
    // The invite repeats `count` times from the announced start. Shrink it to the accepted occurrences only
    // when they are consecutive: RecurringEvent cannot skip dates, so with a cancelled date in between the
    // invite would still show it and drop a valid later date instead.
    if (recurringEventId && evt.recurringEvent) {
      const lastAccepted = updatedBookings[updatedBookings.length - 1];
      const seriesBookingsInRange = await prisma.booking.count({
        where: {
          recurringEventId,
          startTime: { gte: announcedBooking.startTime, lte: lastAccepted.startTime },
        },
      });
      if (seriesBookingsInRange === updatedBookings.length) {
        announcedEvt.recurringEvent = { ...evt.recurringEvent, count: updatedBookings.length };
      }
    }
  }

  try {
    const isHostConfirmationEmailsDisabled =
      eventTypeMetadata?.disableStandardEmails?.confirmation?.host || false;
    const isAttendeeConfirmationEmailDisabled =
      eventTypeMetadata?.disableStandardEmails?.confirmation?.attendee || false;

    if (emailsEnabled) {
      await sendScheduledEmailsAndSMS(
        { ...announcedEvt, additionalInformation: metadata },
        undefined,
        isHostConfirmationEmailsDisabled,
        isAttendeeConfirmationEmailDisabled,
        eventTypeMetadata
      );
    }
  } catch (error) {
    tracingLogger.error(error);
  }

  const triggerForUser = true;
  const userId = booking.userId;

  try {
    const subscribersBookingCreated = await getWebhooks({
      userId,
      eventTypeId: booking.eventTypeId,
      triggerEvent: WebhookTriggerEvents.BOOKING_CREATED,
      teamId: null,
      orgId: null,
      oAuthClientId: platformClientParams?.platformClientId,
    });
    const subscribersMeetingStarted = await getWebhooks({
      userId,
      eventTypeId: booking.eventTypeId,
      triggerEvent: WebhookTriggerEvents.MEETING_STARTED,
      teamId: null,
      orgId: null,
      oAuthClientId: platformClientParams?.platformClientId,
    });
    const subscribersMeetingEnded = await getWebhooks({
      userId,
      eventTypeId: booking.eventTypeId,
      triggerEvent: WebhookTriggerEvents.MEETING_ENDED,
      teamId: null,
      orgId: null,
      oAuthClientId: platformClientParams?.platformClientId,
    });

    const scheduleTriggerPromises: Promise<unknown>[] = [];

    const updatedBookingsWithCalEventResponses = updatedBookings.map((booking) => {
      return {
        ...booking,
        ...getCalEventResponses({
          bookingFields: booking.eventType?.bookingFields ?? null,
          booking,
        }),
      };
    });

    subscribersMeetingStarted.forEach((subscriber) => {
      updatedBookingsWithCalEventResponses.forEach((booking) => {
        scheduleTriggerPromises.push(
          scheduleTrigger({
            booking,
            subscriberUrl: subscriber.subscriberUrl,
            subscriber,
            triggerEvent: WebhookTriggerEvents.MEETING_STARTED,
          })
        );
      });
    });
    subscribersMeetingEnded.forEach((subscriber) => {
      updatedBookingsWithCalEventResponses.forEach((booking) => {
        scheduleTriggerPromises.push(
          scheduleTrigger({
            booking,
            subscriberUrl: subscriber.subscriberUrl,
            subscriber,
            triggerEvent: WebhookTriggerEvents.MEETING_ENDED,
          })
        );
      });
    });

    await Promise.all(scheduleTriggerPromises);

    await scheduleNoShowTriggers({
      booking: {
        startTime: announcedBooking.startTime,
        id: announcedBooking.id,
        location: announcedBooking.location,
        uid: announcedBooking.uid,
      },
      triggerForUser,
      organizerUser: { id: booking.userId },
      eventTypeId: booking.eventTypeId,
      teamId: null,
      orgId: null,
      oAuthClientId: platformClientParams?.platformClientId,
    });

    const eventTypeInfo: EventTypeInfo = {
      eventTitle: eventType?.title,
      eventDescription: eventType?.description,
      requiresConfirmation: eventType?.requiresConfirmation || null,
      price: eventType?.price,
      currency: eventType?.currency,
      length: eventType?.length,
    };

    const payload: EventPayloadType = {
      ...announcedEvt,
      ...eventTypeInfo,
      bookingId: announcedBooking.id,
      eventTypeId: eventType?.id,
      status: "ACCEPTED",
      smsReminderNumber: booking.smsReminderNumber || undefined,
      metadata: meetingUrl ? { videoCallUrl: meetingUrl } : {},
      ...(platformClientParams ? platformClientParams : {}),
    };

    const promises = subscribersBookingCreated.map((sub) =>
      sendPayload(
        sub.secret,
        WebhookTriggerEvents.BOOKING_CREATED,
        new Date().toISOString(),
        sub,
        payload
      ).catch((e) => {
        tracingLogger.error(
          `Error executing webhook for event: ${WebhookTriggerEvents.BOOKING_CREATED}, URL: ${sub.subscriberUrl}, bookingId: ${evt.bookingId}, bookingUid: ${evt.uid}, platformClientId: ${platformClientParams?.platformClientId}`,
          safeStringify(e)
        );
      })
    );

    await Promise.all(promises);
  } catch (error) {
    // Silently fail
    console.error(error);
  }
}
