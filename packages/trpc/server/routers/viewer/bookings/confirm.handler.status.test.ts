import { handleConfirmation } from "@calcom/features/bookings/lib/handleConfirmation";
import { handleWebhookTrigger } from "@calcom/features/bookings/lib/handleWebhookTrigger";
import { processPaymentRefund } from "@calcom/features/bookings/lib/payment/processPaymentRefund";
import { sendDeclinedEmailsAndSMS } from "@calcom/emails/email-manager";
import { prisma } from "@calcom/prisma";
import { BookingStatus } from "@calcom/prisma/enums";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { confirmHandler } from "./confirm.handler";

vi.mock("@calcom/prisma", () => ({
  prisma: {
    booking: {
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    profile: { findFirst: vi.fn().mockResolvedValue(null) },
  },
}));
vi.mock("@calcom/features/bookings/lib/handleConfirmation", () => ({ handleConfirmation: vi.fn() }));
vi.mock("@calcom/features/bookings/lib/handleWebhookTrigger", () => ({ handleWebhookTrigger: vi.fn() }));
vi.mock("@calcom/features/bookings/lib/payment/processPaymentRefund", () => ({
  processPaymentRefund: vi.fn(),
}));
vi.mock("@calcom/emails/email-manager", () => ({ sendDeclinedEmailsAndSMS: vi.fn() }));
vi.mock("@calcom/features/bookings/services/BookingAccessService", () => ({
  BookingAccessService: class {
    doesUserIdHaveAccessToBooking = vi.fn().mockResolvedValue(true);
  },
}));
vi.mock("@calcom/app-store/delegationCredential", () => ({
  getUsersCredentialsIncludeServiceAccountKey: vi.fn().mockResolvedValue([]),
}));
vi.mock("@calcom/app-store/locations", () => ({
  getLocationValueForDB: vi.fn().mockReturnValue({ conferenceCredentialId: undefined }),
}));
vi.mock("@calcom/features/bookings/lib/getAllCredentialsForUsersOnEvent/getAllCredentials", () => ({
  getAllCredentialsIncludeServiceAccountKey: vi.fn().mockResolvedValue([]),
}));
vi.mock("@calcom/features/bookings/lib/getCalEventResponses", () => ({
  getCalEventResponses: vi.fn().mockReturnValue({ responses: {} }),
}));
vi.mock("@calcom/features/eventtypes/di/EventTypeService.container", () => ({
  getEventTypeService: vi.fn(),
}));
vi.mock("@calcom/lib/getOrgIdFromMemberOrTeamId", () => ({ default: vi.fn().mockResolvedValue(null) }));
vi.mock("@calcom/lib/getTeamIdFromEventType", () => ({
  getTeamIdFromEventType: vi.fn().mockResolvedValue(null),
}));
vi.mock("@calcom/i18n/server", () => ({
  getTranslation: vi.fn().mockResolvedValue((key: string) => key),
}));

const HOST_ID = 101;
const BOOKING_ID = 1;

function mockBookingWithStatus(status: BookingStatus) {
  const start = new Date("2027-01-04T10:00:00.000Z");
  vi.mocked(prisma.booking.findUniqueOrThrow).mockResolvedValue({
    id: BOOKING_ID,
    uid: "booking-uid",
    title: "Intro call",
    description: null,
    customInputs: null,
    startTime: start,
    endTime: new Date(start.getTime() + 30 * 60 * 1000),
    attendees: [],
    eventTypeId: null,
    eventType: null,
    responses: {},
    metadata: null,
    userPrimaryEmail: "host@example.com",
    location: null,
    userId: HOST_ID,
    user: {
      id: HOST_ID,
      username: "host",
      email: "host@example.com",
      timeZone: "UTC",
      timeFormat: 24,
      name: "Host",
      destinationCalendar: null,
      locale: "en",
      hideBranding: false,
      profiles: [],
    },
    payment: [],
    destinationCalendar: null,
    paid: false,
    recurringEventId: null,
    status,
    smsReminderNumber: null,
    assignmentReason: [],
  } as unknown as Awaited<ReturnType<typeof prisma.booking.findUniqueOrThrow>>);
}

function callConfirmHandler(confirmed: boolean) {
  return confirmHandler({
    ctx: {
      user: {
        id: HOST_ID,
        uuid: "host-uuid",
        email: "host@example.com",
        username: "host",
        role: "USER",
        destinationCalendar: null,
      },
      traceContext: { traceId: "test", spanId: "test", operation: "test" },
    },
    input: { bookingId: BOOKING_ID, confirmed, reason: confirmed ? undefined : "Not available", emailsEnabled: true },
  });
}

function expectNoSideEffects() {
  expect(handleConfirmation).not.toHaveBeenCalled();
  expect(sendDeclinedEmailsAndSMS).not.toHaveBeenCalled();
  expect(handleWebhookTrigger).not.toHaveBeenCalled();
  expect(processPaymentRefund).not.toHaveBeenCalled();
  expect(prisma.booking.update).not.toHaveBeenCalled();
  expect(prisma.booking.updateMany).not.toHaveBeenCalled();
}

describe("confirmHandler booking status guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe.each([BookingStatus.CANCELLED, BookingStatus.REJECTED, BookingStatus.AWAITING_HOST])(
    "when the booking is %s",
    (status) => {
      it.each([
        ["confirm", true],
        ["reject", false],
      ])("refuses to %s it and has no side effects", async (_action, confirmed) => {
        mockBookingWithStatus(status);

        await expect(callConfirmHandler(confirmed)).rejects.toThrow(
          "Booking is no longer awaiting confirmation"
        );
        expectNoSideEffects();
      });
    }
  );

  it("still reports an already accepted booking as confirmed", async () => {
    mockBookingWithStatus(BookingStatus.ACCEPTED);

    await expect(callConfirmHandler(true)).rejects.toThrow("Booking already confirmed");
    expectNoSideEffects();
  });

  it("confirms a pending booking", async () => {
    mockBookingWithStatus(BookingStatus.PENDING);

    const result = await callConfirmHandler(true);

    expect(result.status).toBe(BookingStatus.ACCEPTED);
    expect(handleConfirmation).toHaveBeenCalledTimes(1);
  });

  it("rejects a pending booking and invalidates its email token", async () => {
    mockBookingWithStatus(BookingStatus.PENDING);

    const result = await callConfirmHandler(false);

    expect(result.status).toBe(BookingStatus.REJECTED);
    expect(prisma.booking.update).toHaveBeenCalledWith({
      where: { id: BOOKING_ID },
      data: expect.objectContaining({ status: BookingStatus.REJECTED, oneTimePassword: null }),
    });
    expect(sendDeclinedEmailsAndSMS).toHaveBeenCalledTimes(1);
  });
});
