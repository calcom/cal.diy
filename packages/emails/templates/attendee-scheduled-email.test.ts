import { describe, expect, it } from "vitest";

import type { CalendarEvent, Person } from "@calcom/types/Calendar";

import AttendeeScheduledEmail from "./attendee-scheduled-email";

function buildEmail(locale: string, translations: Record<string, string> = {}) {
  const attendee = {
    name: "Kim Beispiel",
    email: "kim@example.com",
    timeZone: "Europe/Berlin",
    language: {
      locale,
      translate: (key: string) => translations[key] ?? key,
    },
  } as unknown as Person;

  const calEvent = {
    title: "15 min intro",
    startTime: "2027-03-01T09:15:00.000Z",
    endTime: "2027-03-01T09:30:00.000Z",
    organizer: {
      name: "Ada Host",
      email: "ada@example.com",
      timeZone: "Europe/Berlin",
      timeFormat: "HH:mm",
      language: { locale, translate: (key: string) => translations[key] ?? key },
    },
    attendees: [attendee],
  } as unknown as CalendarEvent;

  return new AttendeeScheduledEmail(calEvent, attendee);
}

describe("AttendeeScheduledEmail.getFormattedDate", () => {
  it("formats the date in German casing and field order", () => {
    expect(buildEmail("de").getFormattedDate()).toContain("Montag, 1. März 2027");
  });

  it("keeps the English format unchanged", () => {
    expect(buildEmail("en").getFormattedDate()).toContain("Monday, March 1, 2027");
  });

  it("falls back to translated day/month names for locales dayjs does not ship", () => {
    const email = buildEmail("da", { monday: "Mandag", march: "Marts" });
    expect(email.getFormattedDate()).toContain("Mandag, Marts 1, 2027");
  });
});
