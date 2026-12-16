import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  eventManagerCreate: vi.fn(),
  getUsersCredentials: vi.fn(),
  getAllCredentials: vi.fn(),
  doesUserIdHaveAccessToBooking: vi.fn(),
  prisma: {
    booking: {
      findUniqueOrThrow: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      groupBy: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    profile: { findFirst: vi.fn() },
  },
}));

vi.mock("@calcom/app-store/delegationCredential", () => ({
  getUsersCredentialsIncludeServiceAccountKey: mocks.getUsersCredentials,
}));
vi.mock("@calcom/emails/email-manager", () => ({
  sendDeclinedEmailsAndSMS: vi.fn(),
  sendScheduledEmailsAndSMS: vi.fn(),
}));
vi.mock("@calcom/features/bookings/lib/EventManager", () => ({
  default: vi.fn().mockImplementation(function MockEventManager() {
    return { create: mocks.eventManagerCreate };
  }),
}));
vi.mock("@calcom/features/bookings/lib/getAllCredentialsForUsersOnEvent/getAllCredentials", () => ({
  getAllCredentialsIncludeServiceAccountKey: mocks.getAllCredentials,
}));
vi.mock("@calcom/features/bookings/lib/getAssignmentReasonCategory", () => ({
  getAssignmentReasonCategory: vi.fn(),
}));
vi.mock("@calcom/features/bookings/lib/getCalEventResponses", () => ({
  getCalEventResponses: vi.fn(() => ({ responses: {}, additionalInformation: {} })),
}));
vi.mock("@calcom/features/bookings/lib/handleWebhookTrigger", () => ({ handleWebhookTrigger: vi.fn() }));
vi.mock("@calcom/features/bookings/lib/handleNewBooking/handleAppsStatus", () => ({
  handleAppsStatus: vi.fn(() => []),
}));
vi.mock("@calcom/features/bookings/lib/handleNewBooking/scheduleNoShowTriggers", () => ({
  scheduleNoShowTriggers: vi.fn(),
}));
vi.mock("@calcom/features/bookings/lib/payment/processPaymentRefund", () => ({
  processPaymentRefund: vi.fn(),
}));
vi.mock("@calcom/features/bookings/services/BookingAccessService", () => ({
  BookingAccessService: vi.fn().mockImplementation(function MockBookingAccessService() {
    return { doesUserIdHaveAccessToBooking: mocks.doesUserIdHaveAccessToBooking };
  }),
}));
vi.mock("@calcom/features/webhooks/lib/getWebhooks", () => ({ default: vi.fn(async () => []) }));
vi.mock("@calcom/features/webhooks/lib/scheduleTrigger", () => ({ scheduleTrigger: vi.fn() }));
vi.mock("@calcom/features/webhooks/lib/sendOrSchedulePayload", () => ({ default: vi.fn() }));
vi.mock("@calcom/i18n/server", () => ({ getTranslation: vi.fn(async () => (key: string) => key) }));
vi.mock("@calcom/lib/CalEventParser", () => ({ getVideoCallUrlFromCalEvent: vi.fn(() => undefined) }));
vi.mock("@calcom/lib/getOrgIdFromMemberOrTeamId", () => ({ default: vi.fn(async () => null) }));
vi.mock("@calcom/lib/getTeamIdFromEventType", () => ({ getTeamIdFromEventType: vi.fn(async () => null) }));
vi.mock("@calcom/lib/logger", () => ({
  default: {
    getSubLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), silly: vi.fn() }),
  },
}));
vi.mock("@calcom/prisma", () => ({ default: mocks.prisma, prisma: mocks.prisma }));

import { BookingStatus } from "@calcom/prisma/enums";
import type { CalendarEvent } from "@calcom/types/Calendar";
import { confirmHandler } from "./confirm.handler";

describe("confirmHandler iCalUID sync", () => {
  const initialICalUID = "booking-uid-123@Cal.diy";
  const ctx: Parameters<typeof confirmHandler>[0]["ctx"] = {
    user: { id: 101, email: "organizer@example.com", username: "organizer", destinationCalendar: null },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.doesUserIdHaveAccessToBooking.mockResolvedValue(true);
    mocks.getUsersCredentials.mockResolvedValue([]);
    mocks.getAllCredentials.mockResolvedValue([]);
    mocks.prisma.profile.findFirst.mockResolvedValue(null);
    mocks.prisma.booking.findFirst.mockResolvedValue(null);
    mocks.prisma.booking.update.mockResolvedValue({
      id: 123,
      uid: "booking-uid-123",
      status: BookingStatus.ACCEPTED,
    });
    mocks.prisma.booking.findUniqueOrThrow.mockResolvedValue({
      id: 123,
      uid: "booking-uid-123",
      iCalUID: initialICalUID,
      title: "30 Min Meeting",
      description: "",
      startTime: new Date("2026-06-01T10:00:00.000Z"),
      endTime: new Date("2026-06-01T10:30:00.000Z"),
      location: "integrations:daily",
      paid: false,
      recurringEventId: null,
      status: BookingStatus.PENDING,
      smsReminderNumber: null,
      customInputs: {},
      responses: {},
      metadata: {},
      userPrimaryEmail: null,
      userId: 101,
      eventTypeId: 1,
      destinationCalendar: null,
      payment: [],
      assignmentReason: [],
      attendees: [
        {
          id: 1,
          name: "Booker",
          email: "booker@example.com",
          timeZone: "UTC",
          locale: "en",
          phoneNumber: null,
        },
      ],
      eventType: {
        id: 1,
        slug: "30min",
        title: "30 Min Meeting",
        requiresConfirmation: true,
        recurringEvent: null,
        metadata: {},
        hideCalendarNotes: false,
        hideCalendarEventDetails: false,
        customInputs: [],
        team: null,
      },
      user: {
        id: 101,
        email: "organizer@example.com",
        name: "Organizer",
        locale: "en",
        timeZone: "UTC",
        timeFormat: 12,
        username: "organizer",
        destinationCalendar: null,
      },
    });
  });

  function mockCalendarCreation(returnedICalUID?: string): void {
    mocks.eventManagerCreate.mockImplementation(async (evt: CalendarEvent) => {
      expect(evt.iCalUID).toBe(initialICalUID);
      if (returnedICalUID) evt.iCalUID = returnedICalUID;
      return {
        results: [],
        referencesToCreate: [{ type: "google_calendar", uid: "google-event-id-1", credentialId: 1 }],
      };
    });
  }

  it("passes booking.iCalUID into calendar event creation and persists calendar-returned iCalUID on confirmation", async () => {
    const calendarAssignedICalUID = "calendar-assigned-uid@google.com";
    mockCalendarCreation(calendarAssignedICalUID);

    await confirmHandler({ ctx, input: { bookingId: 123, confirmed: true, emailsEnabled: true } });

    expect(mocks.prisma.booking.findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({ select: expect.objectContaining({ iCalUID: true }) })
    );
    expect(mocks.prisma.booking.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 123 },
        data: expect.objectContaining({ status: BookingStatus.ACCEPTED, iCalUID: calendarAssignedICalUID }),
      })
    );
  });

  it("preserves booking.iCalUID without overwriting when calendar keeps the same iCalUID", async () => {
    mockCalendarCreation();

    await confirmHandler({ ctx, input: { bookingId: 123, confirmed: true, emailsEnabled: true } });

    const updateCall = mocks.prisma.booking.update.mock.calls[0]?.[0];
    expect(updateCall?.data?.status).toBe(BookingStatus.ACCEPTED);
    expect(updateCall?.data?.iCalUID).toBeUndefined();
  });
});
