import process from "node:process";
import { sendAttendeeReminderEmail } from "@calcom/emails/email-manager";
import { getCalEventResponses } from "@calcom/features/bookings/lib/getCalEventResponses";
import { getTranslation } from "@calcom/i18n/server";
import { isPrismaObjOrUndefined } from "@calcom/lib/isPrismaObj";
import { parseRecurringEvent } from "@calcom/lib/isRecurringEvent";
import prisma, { bookingMinimalSelect } from "@calcom/prisma";
import { BookingStatus } from "@calcom/prisma/enums";
import type { CalendarEvent } from "@calcom/types/Calendar";
import { defaultResponderForAppDir } from "app/api/defaultResponderForAppDir";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const REMINDER_WINDOW_MINUTES = 5;

export async function postHandler(request: NextRequest) {
  const apiKey = request.headers.get("authorization") || request.nextUrl.searchParams.get("apiKey");

  if (process.env.CRON_API_KEY !== apiKey) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const reminderList = await prisma.eventTypeReminder.findMany({
    select: {
      eventTypeId: true,
      minutesBefore: true,
    },
  });

  let notificationsSent = 0;
  const now = new Date();

  for (const reminder of reminderList) {
    const windowStart = new Date(now.getTime() + reminder.minutesBefore * 60 * 1000);
    const windowEnd = new Date(windowStart.getTime() + REMINDER_WINDOW_MINUTES * 60 * 1000);

    const bookings = await prisma.booking.findMany({
      where: {
        eventTypeId: reminder.eventTypeId,
        status: { not: BookingStatus.CANCELLED },
        startTime: {
          gte: windowStart,
          lt: windowEnd,
        },
        reminderDeliveries: {
          none: {
            minutesBefore: reminder.minutesBefore,
          },
        },
      },
      select: {
        ...bookingMinimalSelect,
        location: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            username: true,
            locale: true,
            timeZone: true,
            destinationCalendar: true,
            isPlatformManaged: true,
            platformOAuthClients: {
              select: {
                id: true,
                areEmailsEnabled: true,
              },
            },
          },
        },
        eventType: {
          select: {
            recurringEvent: true,
            bookingFields: true,
            metadata: true,
          },
        },
        responses: true,
        uid: true,
        destinationCalendar: true,
      },
    });

    for (const booking of bookings) {
      const { user } = booking;
      const name = user?.name || user?.username;

      if (!user || !name || !user.timeZone) {
        continue;
      }

      if (user.isPlatformManaged && !user.platformOAuthClients?.[0]?.areEmailsEnabled) {
        continue;
      }

      const tOrganizer = await getTranslation(user.locale ?? "en", "common");

      const attendeesListPromises = booking.attendees.map(
        async (attendee: { name: string; email: string; timeZone: string; locale: string | null }) => {
          return {
            name: attendee.name,
            email: attendee.email,
            timeZone: attendee.timeZone,
            language: {
              translate: await getTranslation(attendee.locale ?? "en", "common"),
              locale: attendee.locale ?? "en",
            },
          };
        }
      );

      const attendeesList = await Promise.all(attendeesListPromises);
      const selectedDestinationCalendar = booking.destinationCalendar || user.destinationCalendar;

      const evt: CalendarEvent = {
        type: booking.title,
        title: booking.title,
        description: booking.description || undefined,
        customInputs: isPrismaObjOrUndefined(booking.customInputs),
        ...getCalEventResponses({
          bookingFields: booking.eventType?.bookingFields ?? null,
          booking,
        }),
        location: booking.location ?? "",
        startTime: booking.startTime.toISOString(),
        endTime: booking.endTime.toISOString(),
        organizer: {
          id: user.id,
          email: booking.userPrimaryEmail ?? user.email,
          name,
          timeZone: user.timeZone,
          language: { translate: tOrganizer, locale: user.locale ?? "en" },
        },
        attendees: attendeesList,
        uid: booking.uid,
        recurringEvent: parseRecurringEvent(booking.eventType?.recurringEvent),
        destinationCalendar: selectedDestinationCalendar ? [selectedDestinationCalendar] : [],
      };

      await sendAttendeeReminderEmail(evt);

      await prisma.bookingReminderDelivery.create({
        data: {
          bookingId: booking.id,
          minutesBefore: reminder.minutesBefore,
        },
      });

      notificationsSent++;
    }
  }

  return NextResponse.json({ notificationsSent });
}

export const POST = defaultResponderForAppDir(postHandler);
