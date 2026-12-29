import dayjs from "@calcom/dayjs";
import { TimeFormat } from "@calcom/lib/timeFormat";
import type { CalendarEvent, Person } from "@calcom/types/Calendar";

const LONG_DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
};

/**
 * Weekday and month names have to come from the recipient's locale, in that locale's own word
 * order. Formatting them with dayjs and then passing the result through t() only worked while
 * dayjs had no data for the locale and fell back to English names: for a locale dayjs does know,
 * such as de, t() was handed "montag" and "märz", matched no key and returned them unchanged,
 * giving "montag, märz 1, 2027" instead of "Montag, 1. März 2027" (#30766).
 */
export function formatLongDate(time: string, timeZone: string, locale: string): string {
  const date = new Date(time);

  try {
    return new Intl.DateTimeFormat(locale, { ...LONG_DATE_OPTIONS, timeZone }).format(date);
  } catch {
    // An unsupported locale tag must not stop the email going out.
    return new Intl.DateTimeFormat("en", { ...LONG_DATE_OPTIONS, timeZone }).format(date);
  }
}

export function getFormattedDate(calEvent: CalendarEvent, attendee: Person): string {
  const inviteeTimeFormat = calEvent.organizer.timeFormat || TimeFormat.TWELVE_HOUR;
  const timezone = attendee.timeZone;
  const locale = attendee.language.locale;

  const getFormattedRecipientTime = (time: string, format: string) => {
    return dayjs(time).tz(timezone).locale(locale).format(format);
  };

  const getInviteeStart = (format: string) => {
    return getFormattedRecipientTime(calEvent.startTime, format);
  };

  const getInviteeEnd = (format: string) => {
    return getFormattedRecipientTime(calEvent.endTime, format);
  };

  return `${getInviteeStart(inviteeTimeFormat)} - ${getInviteeEnd(inviteeTimeFormat)}, ${formatLongDate(
    calEvent.startTime,
    timezone,
    locale
  )}`;
}
