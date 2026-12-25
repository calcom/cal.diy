import { TimeFormat } from "@calcom/lib/timeFormat";
import type { CalendarEvent, Person } from "@calcom/types/Calendar";
import type { TFunction } from "i18next";
import { describe, expect, it, vi } from "vitest";
import AttendeeCancelledEmail from "./attendee-cancelled-email";
import AttendeeScheduledEmail from "./attendee-scheduled-email";

vi.mock("@calcom/prisma", () => ({
  prisma: {},
}));

vi.mock("../lib/generateIcsFile", () => ({
  default: vi.fn(() => "mock-ical-content"),
  GenerateIcsRole: {
    ATTENDEE: "ATTENDEE",
  },
}));

vi.mock("../src/renderEmail", () => ({
  default: vi.fn(() => Promise.resolve("<html>mock-email</html>")),
}));

const t = ((key: string) => key) as TFunction;

class TestableAttendeeScheduledEmail extends AttendeeScheduledEmail {
  getPayload() {
    return this.getNodeMailerPayload();
  }
}

class TestableAttendeeCancelledEmail extends AttendeeCancelledEmail {
  getPayload() {
    return this.getNodeMailerPayload();
  }
}

const createPerson = (overrides: Partial<Person> = {}): Person => ({
  name: "Alice",
  email: "alice@example.com",
  timeZone: "Europe/London",
  language: { translate: t, locale: "en" },
  ...overrides,
});

const createCalEvent = (attendee: Person): CalendarEvent => ({
  type: "test-event",
  title: "Test Event",
  startTime: "2027-03-01T10:00:00Z",
  endTime: "2027-03-01T10:15:00Z",
  organizer: createPerson({
    name: "Organizer",
    email: "organizer@example.com",
    timeZone: "Asia/Tokyo",
    timeFormat: TimeFormat.TWELVE_HOUR,
  }),
  attendees: [attendee],
});

const getConfirmationText = async (attendee: Person) => {
  const email = new TestableAttendeeScheduledEmail(createCalEvent(attendee), attendee);
  const payload = await email.getPayload();
  return payload.text;
};

describe("AttendeeScheduledEmail plain-text body", () => {
  it("includes the meeting date, time and time zone", async () => {
    const text = await getConfirmationText(createPerson());

    expect(text).toContain("when:\nMonday, March 1, 2027 | 10:00am - 10:15am (Europe/London)");
  });

  it("uses the attendee's time zone and 24-hour preference", async () => {
    const text = await getConfirmationText(
      createPerson({ timeZone: "America/New_York", timeFormat: TimeFormat.TWENTY_FOUR_HOUR })
    );

    expect(text).toContain("when:\nMonday, March 1, 2027 | 05:00 - 05:15 (America/New_York)");
  });

  it("localizes the date for the attendee's locale", async () => {
    const text = await getConfirmationText(
      createPerson({
        timeZone: "Europe/Berlin",
        timeFormat: TimeFormat.TWENTY_FOUR_HOUR,
        language: { translate: t, locale: "de" },
      })
    );

    expect(text).toContain("when:\nMontag, 1. März 2027 | 11:00 - 11:15 (Europe/Berlin)");
  });

  it("does not change the cancellation email plain-text body", async () => {
    const attendee = createPerson();
    const email = new TestableAttendeeCancelledEmail(createCalEvent(attendee), attendee);

    const payload = await email.getPayload();

    expect(payload.text).not.toContain("when:");
  });
});
