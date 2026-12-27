import type { TFunction } from "i18next";
import { createEvents } from "ics";
import { Frequency, RRule } from "rrule";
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

type Occurrence = { startTime: Dayjs; endTime: Dayjs; videoCallUrl: string | null };

const buildICalLink = ({
  occurrences,
  title,
  description,
}: {
  occurrences: Occurrence[];
  title: string;
  description: string | null;
}) => {
  // One event per occurrence instead of an RRULE: a rule on a UTC start drifts by an hour after a DST change
  // and can't leave out occurrences that were cancelled or moved.
  const iCalEvent = createEvents(
    occurrences.map(({ startTime, endTime, videoCallUrl }) => ({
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
        minutes: endTime.diff(startTime, "minutes"),
      },
      ...(description ? { description } : {}),
      ...(videoCallUrl ? { location: videoCallUrl } : {}),
    }))
  );

  if (iCalEvent.error) {
    throw iCalEvent.error;
  }

  return `data:text/calendar,${encodeURIComponent(iCalEvent.value ? iCalEvent.value : false)}`;
};

/**
 * Number of repeats needed to reach the last booked occurrence. Cancelled occurrences still use up a repeat, so
 * counting only the booked ones would cut off the end of the series.
 */
const getRecurrenceCount = (recurringEvent: RecurringEventOrPrismaJsonObject, occurrences: Occurrence[]) => {
  if (!recurringEvent || occurrences.length < 2) return occurrences.length;

  // The rule runs in UTC, so a DST change can put the last repeat slightly after the booked time. Hourly and
  // shorter rules get no allowance, as it would count extra repeats.
  const dstAllowanceInHours = Number(recurringEvent.freq) <= Frequency.DAILY ? 2 : 0;
  const lastStartTime = occurrences[occurrences.length - 1].startTime;

  const repeats = new RRule({
    ...recurringEvent,
    count: null,
    tzid: null,
    dtstart: occurrences[0].startTime.toDate(),
    until: lastStartTime.add(dstAllowanceInHours, "hours").toDate(),
  }).all().length;

  return Math.max(repeats, occurrences.length);
};

const buildGoogleCalendarLink = ({
  startTime,
  endTime,
  eventName,
  eventDescription,
  bookingLocation,
  recurringEvent,
  recurrenceCount,
}: {
  startTime: Dayjs;
  endTime: Dayjs;
  eventName: string;
  eventDescription: string | null;
  bookingLocation: string | null;
  recurringEvent: RecurringEventOrPrismaJsonObject;
  recurrenceCount: number;
}) => {
  const startTimeInUtcFormat = startTime.utc().format("YYYYMMDDTHHmmss[Z]");
  const endTimeInUtcFormat = endTime.utc().format("YYYYMMDDTHHmmss[Z]");
  const recurrence =
    recurringEvent && recurrenceCount > 1
      ? encodeURIComponent(new RRule({ ...recurringEvent, count: recurrenceCount }).toString())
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
  recurringBookings,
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
   * The booked occurrences to add for a recurring booking. Without them, only `booking` is added:
   * `eventType.recurringEvent.count` is the maximum a booker can choose, not what was booked.
   */
  recurringBookings?:
    | { startTime: string | Date; endTime: string | Date; videoCallUrl: string | null }[]
    | null;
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
  const recurringEvent = eventType.recurringEvent;

  const occurrences: Occurrence[] = recurringBookings?.length
    ? recurringBookings
        .map((occurrence) => ({
          startTime: dayjs(occurrence.startTime),
          endTime: dayjs(occurrence.endTime),
          videoCallUrl: occurrence.videoCallUrl,
        }))
        .sort((a, b) => a.startTime.valueOf() - b.startTime.valueOf())
    : [{ startTime, endTime, videoCallUrl }];

  const googleCalendarLink = buildGoogleCalendarLink({
    startTime: occurrences[0].startTime,
    endTime: occurrences[0].endTime,
    eventName,
    eventDescription,
    bookingLocation: occurrences[0].videoCallUrl,
    recurringEvent,
    recurrenceCount: getRecurrenceCount(recurringEvent, occurrences),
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
      occurrences,
      title: eventName,
      description: eventDescription ?? null,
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
