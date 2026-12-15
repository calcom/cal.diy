import type { CalendarEvent, Person } from "@calcom/types/Calendar";
import type { TFunction } from "i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendCancelledEmailsAndSMS } from "./email-manager";

const { attendeeCancelledEmailCalls } = vi.hoisted(() => ({
  attendeeCancelledEmailCalls: [] as CalendarEvent[],
}));

vi.mock("@calcom/prisma", () => ({
  prisma: {},
}));

vi.mock("./templates/attendee-cancelled-email", () => ({
  default: class MockAttendeeCancelledEmail {
    constructor(calEvent: CalendarEvent) {
      attendeeCancelledEmailCalls.push(calEvent);
    }
    sendEmail() {
      return Promise.resolve();
    }
  },
}));

vi.mock("./templates/organizer-cancelled-email", () => ({
  default: class MockOrganizerCancelledEmail {
    sendEmail() {
      return Promise.resolve();
    }
  },
}));

vi.mock("../sms/attendee/event-cancelled-sms", () => ({
  default: class MockEventCancelledSMS {
    sendSMSToAttendees() {
      return Promise.resolve();
    }
  },
}));

const t = ((key: string, options?: Record<string, string>) =>
  key === "event_between_users"
    ? `${options?.eventName} between ${options?.host} and ${options?.attendeeName}`
    : key) as unknown as TFunction;

const createPerson = (name: string, email: string): Person => ({
  name,
  email,
  timeZone: "UTC",
  language: { translate: t, locale: "en" },
});

const createCalEvent = (): CalendarEvent =>
  ({
    type: "intro-15",
    title: "15 min intro between Ada Host and Sam Booker",
    length: 15,
    startTime: "2030-01-10T10:00:00.000Z",
    endTime: "2030-01-10T10:15:00.000Z",
    organizer: createPerson("Ada Host", "host@example.com"),
    attendees: [createPerson("Sam Booker", "booker@example.com")],
  }) as CalendarEvent;

describe("sendCancelledEmailsAndSMS", () => {
  beforeEach(() => {
    attendeeCancelledEmailCalls.length = 0;
  });

  it("names the event once in the attendee email when the event type has no custom event name", async () => {
    await sendCancelledEmailsAndSMS(createCalEvent(), { eventName: null, eventType: "15 min intro" });

    expect(attendeeCancelledEmailCalls).toHaveLength(1);
    expect(attendeeCancelledEmailCalls[0].title).toBe("15 min intro between Ada Host and Sam Booker");
  });

  it("fills {Event type title} with the event type title in the attendee email", async () => {
    await sendCancelledEmailsAndSMS(createCalEvent(), {
      eventName: "{Event type title} with {Scheduler}",
      eventType: "15 min intro",
    });

    expect(attendeeCancelledEmailCalls[0].title).toBe("15 min intro with Sam Booker");
  });

  it("keeps the booking title when the event type title is unknown", async () => {
    await sendCancelledEmailsAndSMS(createCalEvent(), { eventName: null });

    expect(attendeeCancelledEmailCalls[0].title).toBe("15 min intro between Ada Host and Sam Booker");
  });
});
