import type { CalendarEvent } from "@calcom/types/Calendar";
import type { TFunction } from "i18next";
import { describe, expect, it, vi } from "vitest";
import AttendeeWasRequestedToRescheduleEmail from "./attendee-was-requested-to-reschedule-email";
import OrganizerRequestedToRescheduleEmail from "./organizer-requested-to-reschedule-email";

vi.mock("../src/renderEmail", () => ({ default: vi.fn().mockResolvedValue("<html></html>") }));
vi.mock("../lib/generateIcsFile", () => ({
  default: vi.fn().mockReturnValue(null),
  GenerateIcsRole: { ATTENDEE: "attendee", ORGANIZER: "organizer" },
}));

const t = ((key: string, vars?: Record<string, unknown>) => {
  if (key === "requested_to_reschedule_subject_attendee") {
    return `Action Required Reschedule: Please book a new time for ${String(vars?.eventType)} with ${String(vars?.name)}`;
  }
  if (key === "rescheduled_event_type_subject") {
    return `Request for reschedule sent: ${String(vars?.eventType)} with ${String(vars?.name)}`;
  }
  return key;
}) as unknown as TFunction;

const buildCalEvent = (): CalendarEvent =>
  ({
    type: "intro-15",
    title: "15 min intro between Ada Host and Rio Sample",
    startTime: "2027-03-01T14:45:00.000Z",
    endTime: "2027-03-01T15:00:00.000Z",
    organizer: {
      name: "Ada Host",
      email: "ada@example.com",
      timeZone: "UTC",
      language: { translate: t, locale: "en" },
    },
    attendees: [
      {
        name: "Rio Sample",
        email: "rio@example.com",
        timeZone: "UTC",
        language: { translate: t, locale: "en" },
      },
    ],
  }) as CalendarEvent;

class TestAttendeeEmail extends AttendeeWasRequestedToRescheduleEmail {
  public async getPayload() {
    return await this.getNodeMailerPayload();
  }
}

class TestOrganizerEmail extends OrganizerRequestedToRescheduleEmail {
  public async getPayload() {
    return await this.getNodeMailerPayload();
  }
}

const rescheduleLink = "https://cal.example.com/reschedule/abc";

describe("request reschedule email subjects", () => {
  it("names the event type by its title in the attendee email", async () => {
    const email = new TestAttendeeEmail(buildCalEvent(), {
      rescheduleLink,
      eventTypeTitle: "15 min intro",
    });

    const payload = await email.getPayload();

    expect(payload.subject).toBe(
      "Action Required Reschedule: Please book a new time for 15 min intro with Rio Sample"
    );
  });

  it("names the event type by its title in the organizer email", async () => {
    const email = new TestOrganizerEmail(buildCalEvent(), {
      rescheduleLink,
      eventTypeTitle: "15 min intro",
    });

    const payload = await email.getPayload();

    expect(payload.subject).toBe("Request for reschedule sent: 15 min intro with Rio Sample");
  });

  it("falls back to the calendar event type when no event type title is given", async () => {
    const attendeeEmail = new TestAttendeeEmail(buildCalEvent(), { rescheduleLink });
    const organizerEmail = new TestOrganizerEmail(buildCalEvent(), { rescheduleLink });

    const attendeePayload = await attendeeEmail.getPayload();
    const organizerPayload = await organizerEmail.getPayload();

    expect(attendeePayload.subject).toBe(
      "Action Required Reschedule: Please book a new time for intro-15 with Rio Sample"
    );
    expect(organizerPayload.subject).toBe("Request for reschedule sent: intro-15 with Rio Sample");
  });
});
