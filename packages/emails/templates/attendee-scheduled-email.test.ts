import type { CalendarEvent, Person } from "@calcom/types/Calendar";
import type { TFunction } from "i18next";
import { describe, expect, it } from "vitest";
import AttendeeScheduledEmail from "./attendee-scheduled-email";

class TestAttendeeScheduledEmail extends AttendeeScheduledEmail {
  public async getPayload(): Promise<Record<string, unknown>> {
    return await this.getNodeMailerPayload();
  }
}

const createPerson = (name: string, email: string, locale: string, t: TFunction): Person => ({
  name,
  email,
  timeZone: "Europe/Copenhagen",
  language: {
    locale,
    translate: t,
  },
});

describe("AttendeeScheduledEmail", () => {
  it("renders the date in Danish for Danish recipients", async () => {
    const t = ((key: string) => key) as unknown as TFunction;
    const attendee = createPerson("Kim Eksempel", "kim@example.com", "da", t);
    const organizer = createPerson("Ada Vært", "ada@example.com", "en", t);

    const calEvent = {
      title: "15 min møde",
      type: "15 min møde",
      startTime: "2027-03-01T09:00:00.000Z",
      endTime: "2027-03-01T09:30:00.000Z",
      organizer,
      attendees: [attendee],
      uid: "test-booking-uid",
      iCalUID: "test-booking-uid@example.com",
      hideOrganizerEmail: false,
      responses: {},
    } as unknown as CalendarEvent;

    const email = new TestAttendeeScheduledEmail(calEvent, attendee);
    const payload = await email.getPayload();
    if (!("html" in payload) || typeof payload.html !== "string") {
      throw new Error("Expected the email payload to contain HTML");
    }
    const html = payload.html;

    expect(html).toContain("mandag");
    expect(html).toContain("marts");
    expect(html).not.toContain("Monday");
    expect(html).not.toContain("March");
  });
});
