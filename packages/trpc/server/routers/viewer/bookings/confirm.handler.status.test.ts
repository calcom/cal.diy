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
      findFirst: vi.fn().mockResolvedValue({ id: 1 }),
      findMany: vi.fn(),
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

const UNPAID_PAYMENT = [{ id: 7, success: false, amount: 5000 }];

/**
 * updateMany changes a row only if it is one of `ids` and the write itself requires PENDING, so a write that
 * lost its status guard matches nothing and the tests below fail.
 */
function onlyStillPending(ids: number[]) {
  vi.mocked(prisma.booking.updateMany).mockImplementation((async ({
    where,
  }: {
    where: { id: number; status?: BookingStatus };
  }) => ({
    count: ids.includes(where.id) && where.status === BookingStatus.PENDING ? 1 : 0,
  })) as never);
}

function mockBookingWithStatus(
  status: BookingStatus,
  overrides: { payment?: unknown[]; recurringEventId?: string } = {}
) {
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
    ...overrides,
  } as unknown as Awaited<ReturnType<typeof prisma.booking.findUniqueOrThrow>>);
}

function callConfirmHandler(confirmed: boolean, recurringEventId?: string) {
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
    input: {
      bookingId: BOOKING_ID,
      recurringEventId,
      confirmed,
      reason: confirmed ? undefined : "Not available",
      emailsEnabled: true,
    },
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
    onlyStillPending([1, 2, 3]);
    vi.mocked(processPaymentRefund).mockResolvedValue(undefined as never);
  });

  describe.each([
    BookingStatus.CANCELLED,
    BookingStatus.REJECTED,
    BookingStatus.AWAITING_HOST,
  ])("when the booking is %s", (status) => {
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
  });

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
    expect(prisma.booking.updateMany).toHaveBeenCalledWith({
      where: { id: BOOKING_ID, status: BookingStatus.PENDING },
      data: expect.objectContaining({ status: BookingStatus.REJECTED, oneTimePassword: null }),
    });
    expect(sendDeclinedEmailsAndSMS).toHaveBeenCalledTimes(1);
  });

  describe("when the booking is cancelled after the status check", () => {
    it("does not revive an unpaid booking", async () => {
      mockBookingWithStatus(BookingStatus.PENDING, { payment: UNPAID_PAYMENT });
      onlyStillPending([]);

      await expect(callConfirmHandler(true)).rejects.toThrow("Booking is no longer awaiting confirmation");
      expect(prisma.booking.updateMany).toHaveBeenCalledWith({
        where: { id: BOOKING_ID, status: BookingStatus.PENDING },
        data: { status: BookingStatus.ACCEPTED },
      });
      expect(handleConfirmation).not.toHaveBeenCalled();
    });

    it("still accepts an unpaid booking that is pending", async () => {
      mockBookingWithStatus(BookingStatus.PENDING, { payment: UNPAID_PAYMENT });

      const result = await callConfirmHandler(true);

      expect(result.status).toBe(BookingStatus.ACCEPTED);
      expect(handleConfirmation).not.toHaveBeenCalled();
    });

    it("does not turn the cancellation into a rejection, refund, email or webhook", async () => {
      mockBookingWithStatus(BookingStatus.PENDING, { payment: UNPAID_PAYMENT });
      onlyStillPending([]);

      await expect(callConfirmHandler(false)).rejects.toThrow("Booking is no longer awaiting confirmation");
      expect(processPaymentRefund).not.toHaveBeenCalled();
      expect(sendDeclinedEmailsAndSMS).not.toHaveBeenCalled();
      expect(handleWebhookTrigger).not.toHaveBeenCalled();
    });

    it("does not reject a series whose occurrences were all cancelled meanwhile", async () => {
      mockBookingWithStatus(BookingStatus.PENDING, { recurringEventId: "series" });
      vi.mocked(prisma.booking.findMany).mockResolvedValue([
        {
          id: 1,
          uid: "booking-1",
          startTime: new Date("2027-01-04T10:00:00Z"),
          endTime: new Date("2027-01-04T10:30:00Z"),
        },
      ] as never);
      onlyStillPending([]);

      await expect(callConfirmHandler(false, "series")).rejects.toThrow(
        "Booking is no longer awaiting confirmation"
      );
      expect(sendDeclinedEmailsAndSMS).not.toHaveBeenCalled();
      expect(handleWebhookTrigger).not.toHaveBeenCalled();
    });
  });

  it("refunds a rejected booking only after the rejection is written", async () => {
    mockBookingWithStatus(BookingStatus.PENDING, { payment: UNPAID_PAYMENT });

    await callConfirmHandler(false);

    expect(processPaymentRefund).toHaveBeenCalledTimes(1);
    expect(vi.mocked(prisma.booking.updateMany).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(processPaymentRefund).mock.invocationCallOrder[0]
    );
  });

  it("still announces a rejection when the refund fails", async () => {
    mockBookingWithStatus(BookingStatus.PENDING, { payment: UNPAID_PAYMENT });
    vi.mocked(processPaymentRefund).mockRejectedValue(new Error("Stripe unavailable"));

    const result = await callConfirmHandler(false);

    expect(result.status).toBe(BookingStatus.REJECTED);
    expect(sendDeclinedEmailsAndSMS).toHaveBeenCalledTimes(1);
    expect(handleWebhookTrigger).toHaveBeenCalledTimes(1);
  });

  it("announces the earliest rejected occurrence when the booking acted on was cancelled meanwhile", async () => {
    mockBookingWithStatus(BookingStatus.PENDING, { recurringEventId: "series" });
    vi.mocked(prisma.booking.findMany).mockResolvedValue([
      {
        id: 1,
        uid: "booking-1",
        startTime: new Date("2027-01-04T10:00:00Z"),
        endTime: new Date("2027-01-04T10:30:00Z"),
      },
      {
        id: 2,
        uid: "booking-2",
        startTime: new Date("2027-01-11T10:00:00Z"),
        endTime: new Date("2027-01-11T10:30:00Z"),
      },
      {
        id: 3,
        uid: "booking-3",
        startTime: new Date("2027-01-18T10:00:00Z"),
        endTime: new Date("2027-01-18T10:30:00Z"),
      },
    ] as never);
    onlyStillPending([2, 3]);

    await callConfirmHandler(false, "series");

    expect(prisma.booking.updateMany).toHaveBeenCalledTimes(3);
    const secondOccurrence = {
      uid: "booking-2",
      startTime: "2027-01-11T10:00:00.000Z",
      endTime: "2027-01-11T10:30:00.000Z",
    };
    expect(sendDeclinedEmailsAndSMS).toHaveBeenCalledWith(
      expect.objectContaining(secondOccurrence),
      undefined
    );
    expect(handleWebhookTrigger).toHaveBeenCalledWith(
      expect.objectContaining({
        webhookData: expect.objectContaining({
          ...secondOccurrence,
          bookingId: 2,
          status: BookingStatus.REJECTED,
        }),
      })
    );
  });
});
