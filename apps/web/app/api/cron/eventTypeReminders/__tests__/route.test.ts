import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sendAttendeeReminderEmail: vi.fn(),
  eventTypeReminderFindMany: vi.fn(),
  bookingFindMany: vi.fn(),
  deliveryCreate: vi.fn(),
}));

vi.mock("@calcom/emails/email-manager", () => ({
  sendAttendeeReminderEmail: mocks.sendAttendeeReminderEmail,
}));

vi.mock("@calcom/prisma", () => ({
  default: {
    eventTypeReminder: { findMany: mocks.eventTypeReminderFindMany },
    booking: { findMany: mocks.bookingFindMany },
    bookingReminderDelivery: { create: mocks.deliveryCreate },
  },
  bookingMinimalSelect: {},
}));

vi.mock("app/api/defaultResponderForAppDir", () => ({
  defaultResponderForAppDir: (handler: unknown) => handler,
}));

vi.mock("@calcom/features/bookings/lib/getCalEventResponses", () => ({
  getCalEventResponses: () => ({}),
}));

vi.mock("@calcom/lib/isPrismaObj", () => ({
  isPrismaObjOrUndefined: () => ({}),
}));

vi.mock("@calcom/lib/isRecurringEvent", () => ({
  parseRecurringEvent: () => null,
}));

vi.mock("@calcom/i18n/server", () => ({
  getTranslation: vi.fn().mockResolvedValue((key: string) => key),
}));

function makeRequest(apiKey = "test-key") {
  return {
    headers: { get: (name: string) => (name === "authorization" ? apiKey : null) },
    nextUrl: { searchParams: new URLSearchParams() },
  } as unknown as NextRequest;
}

function makeBooking() {
  return {
    id: 11,
    uid: "booking-uid",
    title: "Architecture review",
    description: "Review the reminder flow",
    userPrimaryEmail: null,
    customInputs: null,
    location: "Cal Video",
    startTime: new Date(Date.now() + 60 * 60 * 1000),
    endTime: new Date(Date.now() + 90 * 60 * 1000),
    attendees: [
      {
        name: "Ada",
        email: "ada@example.com",
        timeZone: "Europe/London",
        locale: "en",
      },
    ],
    responses: {},
    eventType: {
      recurringEvent: null,
      bookingFields: [],
      metadata: {},
    },
    user: {
      id: 5,
      email: "host@example.com",
      name: "Host",
      username: "host",
      locale: "en",
      timeZone: "Europe/London",
      destinationCalendar: null,
      isPlatformManaged: false,
      platformOAuthClients: [],
    },
    destinationCalendar: null,
  };
}

describe("eventTypeReminders cron", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("CRON_API_KEY", "test-key");
    mocks.eventTypeReminderFindMany.mockResolvedValue([]);
    mocks.bookingFindMany.mockResolvedValue([]);
  });

  it("rejects a request without the cron key", async () => {
    const { postHandler } = await import("../route");
    const response = await postHandler(makeRequest("wrong-key"));

    expect(response.status).toBe(401);
    expect(mocks.eventTypeReminderFindMany).not.toHaveBeenCalled();
  });

  it("sends a reminder and records delivery for an eligible booking", async () => {
    mocks.eventTypeReminderFindMany.mockResolvedValue([{ eventTypeId: 3, minutesBefore: 60 }]);
    mocks.bookingFindMany.mockResolvedValue([makeBooking()]);

    const { postHandler } = await import("../route");
    const response = await postHandler(makeRequest());

    expect(response.status).toBe(200);
    expect(mocks.sendAttendeeReminderEmail).toHaveBeenCalledTimes(1);
    expect(mocks.deliveryCreate).toHaveBeenCalledWith({
      data: { bookingId: 11, minutesBefore: 60 },
    });
  });

  it("does not send when no booking is due", async () => {
    mocks.eventTypeReminderFindMany.mockResolvedValue([{ eventTypeId: 3, minutesBefore: 60 }]);
    mocks.bookingFindMany.mockResolvedValue([]);

    const { postHandler } = await import("../route");
    const response = await postHandler(makeRequest());

    expect(response.status).toBe(200);
    expect(mocks.sendAttendeeReminderEmail).not.toHaveBeenCalled();
    expect(mocks.deliveryCreate).not.toHaveBeenCalled();
  });
});
