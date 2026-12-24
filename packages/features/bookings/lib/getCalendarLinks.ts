import type { TFunction } from "i18next";
import { createEvents } from "ics";
import { RRule } from "rrule";
import type { z } from "zod";

import type { Dayjs } from "@calcom/dayjs";
import dayjs from "@calcom/dayjs";
import type { Prisma } from "@calcom/prisma/client";
import type { nameObjectSchema } from "@calcom/features/eventtypes/lib/eventNaming";
import { getEventName } from "@calcom/features/eventtypes/lib/eventNaming";
import { bookingMetadataSchema } from "@calcom/prisma/zod-utils";
import type { RecurringEvent } from "@calcom/types/Calendar";

type RecurringEventOrPrismaJsonObject = RecurringEvent | Prisma.JsonObject | null | undefined;
export const enum CalendarLinkType {
  GOOGLE_CALENDAR = "googleCalendar",
  MICROSOFT_OFFICE = "microsoftOffice",
  MICROSOFT_OUTLOOK = "microsoftOutlook",
  ICS = "ics",
}

const buildICalLink = ({
  startTimes,
  durationInMinutes,
  title,
  description,
  location,
}: {
  startTimes: Dayjs[];
  durationInMinutes: number;
  title: string;
  description: string | null;
  location: string | null;
}) => {
  // One event per occurrence instead of an RRULE: a rule on a UTC start drifts by an hour after a DST change
  // and can't leave out occurrences that were cancelled or moved.
  const iCalEvent = createEvents(
    startTimes.map((startTime) => ({
      start: [
        startTime.toDate().getUTCFullYear(),
        (startTime.toDate().getUTCMonth() as number) + 1,
        startTime.toDate().getUTCDate(),
        startTime.toDate().getUTCHours(),
        startTime.toDate().getUTCMinutes(),
      ],
      startInputType: "utc",
      title,
      duration: {
        minutes: durationInMinutes,
      },
      ...(description ? { description } : {}),
      ...(location ? { location } : {}),
    }))
  );

  if (iCalEvent.error) {
    throw iCalEvent.error;
  }

  return `data:text/calendar,${encodeURIComponent(iCalEvent.value ? iCalEvent.value : false)}`;
};

const buildGoogleCalendarLink = ({
  startTime,
  endTime,
  eventName,
  eventDescription,
  bookingLocation,
  recurringEvent,
  occurrenceCount,
}: {
  startTime: Dayjs;
  endTime: Dayjs;
  eventName: string;
  eventDescription: string | null;
  bookingLocation: string | null;
  recurringEvent: RecurringEventOrPrismaJsonObject;
  occurrenceCount: number;
}) => {
  const startTimeInUtcFormat = startTime.utc().format("YYYYMMDDTHHmmss[Z]");
  const endTimeInUtcFormat = endTime.utc().format("YYYYMMDDTHHmmss[Z]");
  const recurrence =
    recurringEvent && occurrenceCount > 1
      ? encodeURIComponent(new RRule({ ...recurringEvent, count: occurrenceCount }).toString())
      : "";

  const location = bookingLocation ? encodeURIComponent(bookingLocation) : "";
  const description = encodeURIComponent(eventDescription ?? "");

  const googleCalendarLink = `https://calendar.google.com/calendar/r/eventedit?dates=${startTimeInUtcFormat}/${endTimeInUtcFormat}&text=${eventName}&details=${description}${
    location ? `&location=${location}` : ""
  }${recurrence ? `&recur=${recurrence}` : ""}`;

  return googleCalendarLink;
};

const buildMicrosoftOfficeLink = ({
  startTime,
  endTime,
  eventName,
  eventDescription,
  bookingLocation,
}: {
  startTime: Dayjs;
  endTime: Dayjs;
  eventName: string;
  eventDescription: string | null;
  bookingLocation: string | null;
}) => {
  const startTimeInUtcFormat = startTime.utc().format();
  const endTimeInUtcFormat = endTime.utc().format();
  const location = bookingLocation ? encodeURIComponent(bookingLocation) : "";
  const description = encodeURIComponent(eventDescription ?? "");

  // TODO: Why do we need to encode URI this href but not the google calendar link?
  const microsoftOfficeLink = `https://outlook.office.com/calendar/0/deeplink/compose?body=${description}&enddt=${endTimeInUtcFormat}&path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&startdt=${startTimeInUtcFormat}&subject=${eventName}${
    location ? `&location=${location}` : ""
  }`;
  return microsoftOfficeLink;
};

const buildMicrosoftOutlookLink = ({
  startTime,
  endTime,
  eventName,
  eventDescription,
  bookingLocation,
}: {
  startTime: Dayjs;
  endTime: Dayjs;
  eventName: string;
  eventDescription: string | null;
  bookingLocation: string | null;
}) => {
  const startTimeInUtcFormat = startTime.utc().format();
  const endTimeInUtcFormat = endTime.utc().format();
  const location = bookingLocation ? encodeURIComponent(bookingLocation) : "";
  const microsoftOutlookLink =
    encodeURI(
      `https://outlook.live.com/calendar/0/deeplink/compose?body=${eventDescription}&enddt=${endTimeInUtcFormat}&path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&startdt=${startTimeInUtcFormat}&subject=${eventName}`
    ) + (location ? `&location=${location}` : "");
  return microsoftOutlookLink;
};

export const getCalendarLinks = ({
  booking,
  eventType,
  recurringBookingStartTimes,
  t,
}: {
  booking: {
    startTime: Date;
    endTime: Date;
    location: string | null;
    title: string;
    responses: Prisma.JsonObject;
    metadata: Prisma.JsonObject | null;
  };
  eventType: {
    recurringEvent: RecurringEventOrPrismaJsonObject;
    description?: string | null;
    eventName?: string | null;
    isDynamic: boolean;
    length: number;
    team?: {
      name: string;
    } | null;
    users: {
      name: string | null;
    }[];
    title: string;
  };
  /**
   * Start times of the booked occurrences to add for a recurring booking. Without it, only `booking` is added:
   * `eventType.recurringEvent.count` is the maximum a booker can choose, not what was booked.
   */
  recurringBookingStartTimes?: (string | Date)[] | null;
  t: TFunction;
}) => {
  let evtName = eventType.eventName;
  const videoCallUrl = bookingMetadataSchema.parse(booking?.metadata || {})?.videoCallUrl ?? null;

  if (eventType.isDynamic && booking.responses.title) {
    evtName = booking.responses.title as string;
  }
  const eventNameObject = {
    attendeeName: booking.responses.name as z.infer<typeof nameObjectSchema> | string,
    eventType: eventType.title,
    eventName: evtName,
    host: eventType.team?.name || eventType.users[0]?.name || "Nameless",
    location: booking.location,
    bookingFields: booking.responses,
    eventDuration: dayjs(booking.endTime).diff(booking.startTime, "minutes"),
    t,
  };

  // Create event name and description
  const eventName = getEventName(eventNameObject, true);
  const eventDescription = eventType.description || "";

  // Calculate start and end times
  const startTime = dayjs(booking.startTime);
  const endTime = dayjs(booking.endTime);
  const durationInMinutes = endTime.diff(startTime, "minutes");
  const recurringEvent = eventType.recurringEvent;

  const occurrences = recurringBookingStartTimes?.length
    ? recurringBookingStartTimes.map((time) => dayjs(time)).sort((a, b) => a.valueOf() - b.valueOf())
    : [startTime];

  const googleCalendarLink = buildGoogleCalendarLink({
    startTime: occurrences[0],
    endTime: occurrences[0].add(durationInMinutes, "minutes"),
    eventName,
    eventDescription,
    bookingLocation: videoCallUrl ?? null,
    recurringEvent,
    occurrenceCount: occurrences.length,
  });

  const microsoftOfficeLink = buildMicrosoftOfficeLink({
    startTime,
    endTime,
    eventName,
    eventDescription,
    bookingLocation: videoCallUrl,
  });

  const microsoftOutlookLink = buildMicrosoftOutlookLink({
    startTime,
    endTime,
    eventName,
    eventDescription,
    bookingLocation: videoCallUrl,
  });

  // Generate ICS file link
  let icsFileLink = "";
  try {
    icsFileLink = buildICalLink({
      startTimes: occurrences,
      durationInMinutes,
      title: eventName,
      description: eventDescription ?? null,
      location: videoCallUrl ?? null,
    });
  } catch (error) {
    console.error("Error generating ICS file", error);
  }

  return [
    {
      label: "Google Calendar",
      id: CalendarLinkType.GOOGLE_CALENDAR,
      link: googleCalendarLink,
    },
    {
      label: "Microsoft Office",
      id: CalendarLinkType.MICROSOFT_OFFICE,
      link: microsoftOfficeLink,
    },
    {
      label: "Microsoft Outlook",
      id: CalendarLinkType.MICROSOFT_OUTLOOK,
      link: microsoftOutlookLink,
    },
    {
      label: "ICS",
      id: CalendarLinkType.ICS,
      link: icsFileLink,
    },
  ];
};
