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

const MANAGE_LINK_TEXT = "need_to_reschedule_or_cancel";

const t = ((key: string) => key) as TFunction;

class TestableAttendeeCancelledEmail extends AttendeeCancelledEmail {
  getPayload() {
    return this.getNodeMailerPayload();
  }
}

class TestableAttendeeScheduledEmail extends AttendeeScheduledEmail {
  getPayload() {
    return this.getNodeMailerPayload();
  }
}

const createPerson = (name: string, email: string): Person => ({
  name,
  email,
  timeZone: "UTC",
  language: {
    translate: t,
    locale: "en",
  },
});

const createCalEvent = (overrides: Partial<CalendarEvent> = {}): CalendarEvent => ({
  type: "test-event",
  title: "Test Event",
  startTime: "2024-01-01T10:00:00Z",
  endTime: "2024-01-01T11:00:00Z",
  uid: "booking-uid",
  bookerUrl: "https://cal.example.com",
  organizer: createPerson("Organizer", "organizer@example.com"),
  attendees: [createPerson("Alice", "alice@example.com")],
  ...overrides,
});

describe("AttendeeCancelledEmail plain-text body", () => {
  it("does not offer to reschedule or cancel an already cancelled booking", async () => {
    const calEvent = createCalEvent({ cancellationReason: "No longer needed" });
    const email = new TestableAttendeeCancelledEmail(calEvent, calEvent.attendees[0]);

    const payload = await email.getPayload();

    expect(payload.text).toContain("event_request_cancelled");
    expect(payload.text).not.toContain(MANAGE_LINK_TEXT);
    expect(payload.text).not.toContain("/booking/booking-uid?changes=true");
  });

  it("keeps the manage link in the scheduled email plain-text body", async () => {
    const calEvent = createCalEvent();
    const email = new TestableAttendeeScheduledEmail(calEvent, calEvent.attendees[0]);

    const payload = await email.getPayload();

    expect(payload.text).toContain(
      `${MANAGE_LINK_TEXT} https://cal.example.com/booking/booking-uid?changes=true`
    );
  });
});
