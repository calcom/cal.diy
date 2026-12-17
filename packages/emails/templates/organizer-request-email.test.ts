import { getTranslation } from "@calcom/i18n/server";
import type { CalendarEvent } from "@calcom/types/Calendar";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import renderEmail from "../src/renderEmail";
import OrganizerRequestEmail from "./organizer-request-email";

vi.mock("@calcom/features/flags/operations/check-if-user-has-feature.controller", () => ({
  checkIfUserHasFeatureController: vi.fn().mockResolvedValue(false),
}));

vi.mock("@calcom/lib/crypto", () => ({
  symmetricEncrypt: vi.fn(() => "mock-token"),
}));

class TestOrganizerRequestEmail extends OrganizerRequestEmail {
  public getRenderedTextBody(): string {
    return this.getTextBody();
  }
}

async function createCalEvent(overrides: Partial<CalendarEvent> = {}): Promise<CalendarEvent> {
  const t = await getTranslation("en", "common");
  return {
    type: "30 Min Meeting",
    title: "30 Min Meeting between Alice and Bob",
    startTime: "2027-01-01T10:00:00.000Z",
    endTime: "2027-01-01T10:30:00.000Z",
    uid: "test-booking-uid",
    organizer: {
      id: 1,
      name: "Alice",
      email: "alice@example.com",
      timeZone: "UTC",
      language: {
        translate: t,
        locale: "en",
      },
    },
    attendees: [
      {
        name: "Bob",
        email: "bob@example.com",
        timeZone: "UTC",
        language: {
          translate: t,
          locale: "en",
        },
      },
    ],
    ...overrides,
  };
}

describe("OrganizerRequestEmail", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_WEBAPP_URL", "http://localhost:3000");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("renders a valid upcoming bookings URL in the plain-text body", async () => {
    const calEvent = await createCalEvent();
    const email = new TestOrganizerRequestEmail({ calEvent });

    const text = email.getRenderedTextBody();

    expect(text).toContain("http://localhost:3000/bookings/upcoming");
    expect(text).not.toContain(" + ");
  });

  it("renders a valid recurring bookings URL in the plain-text body for recurring events", async () => {
    const calEvent = await createCalEvent({
      recurringEvent: { freq: 2, count: 3, interval: 1 },
    });
    const email = new TestOrganizerRequestEmail({ calEvent });

    const text = email.getRenderedTextBody();

    expect(text).toContain("http://localhost:3000/bookings/recurring");
    expect(text).not.toContain(" + ");
  });

  it("translates and interpolates the HTML title for OrganizerRequestEmail", async () => {
    const calEvent = await createCalEvent();

    const html = await renderEmail("OrganizerRequestEmail", {
      calEvent,
      attendee: calEvent.organizer,
    });

    expect(html).toContain("<title>Awaiting approval: 30 Min Meeting between Alice and Bob at ");
    expect(html).not.toContain("<title>event_awaiting_approval_subject</title>");
    expect(html).not.toContain("{{title}}");
    expect(html).not.toContain("{{date}}");
  });

  it("translates and interpolates the HTML title for OrganizerRequestEmailV2", async () => {
    const calEvent = await createCalEvent();

    const html = await renderEmail("OrganizerRequestEmailV2", {
      calEvent,
      attendee: calEvent.organizer,
    });

    expect(html).toContain("<title>Awaiting approval: 30 Min Meeting between Alice and Bob at ");
    expect(html).not.toContain("<title>event_awaiting_approval_subject</title>");
  });

  it("preserves already-translated subjects containing colons", async () => {
    const calEvent = await createCalEvent();

    const html = await renderEmail("AttendeeRequestEmail", {
      calEvent,
      attendee: calEvent.attendees[0],
    });

    expect(html).toContain("<title>Booking submitted: 30 Min Meeting between Alice and Bob at ");
  });
});
