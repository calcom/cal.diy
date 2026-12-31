/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
// TODO: Bring this test back with the correct setup (no illegal imports)
// NOTE: All imports except vitest are deferred to inside the skipped describe blocks
// to prevent module loading side effects during test collection (which can cause
// "Closing rpc while fetch was pending" errors from Salesforce GraphQL module imports)
import { setupAndTeardown } from "@calcom/testing/lib/bookingScenario/setupAndTeardown";
import { describe, beforeEach, vi, expect, test } from "vitest";

//eslint-disable-next-line playwright/no-skipped-test
describe.skip("confirmHandler", () => {
  beforeEach(() => {
    // Reset all mocks before each test
    vi.clearAllMocks();
    // mockNoTranslations();
  });

  test("should successfully confirm booking when event type doesn't have any default location", async ({
    emails,
  }) => {
    const attendeeUser = getOrganizer({
      email: "test@example.com",
      name: "test name",
      id: 102,
      schedules: [TestData.schedules.IstWorkHours],
    });

    const organizer = getOrganizer({
      name: "Organizer",
      email: "organizer@example.com",
      id: 101,
      schedules: [TestData.schedules.IstWorkHours],
    });

    const uidOfBooking = "n5Wv3eHgconAED2j4gcVhP";
    const iCalUID = `${uidOfBooking}@Cal.diy`;

    const { dateString: plus1DateString } = getDate({ dateIncrement: 1 });

    await createBookingScenario(
      getScenarioData({
        webhooks: [
          {
            userId: organizer.id,
            eventTriggers: ["BOOKING_CREATED"],
            subscriberUrl: "http://my-webhook.example.com",
            active: true,
            eventTypeId: 1,
            appId: null,
          },
        ],
        workflows: [
          {
            userId: organizer.id,
            trigger: "NEW_EVENT",
            action: "EMAIL_HOST",
            template: "REMINDER",
            activeOn: [1],
          },
        ],
        eventTypes: [
          {
            id: 1,
            slotInterval: 15,
            length: 15,
            locations: [],
            users: [
              {
                id: 101,
              },
            ],
          },
        ],
        bookings: [
          {
            id: 101,
            uid: uidOfBooking,
            eventTypeId: 1,
            status: BookingStatus.PENDING,
            startTime: `${plus1DateString}T05:00:00.000Z`,
            endTime: `${plus1DateString}T05:15:00.000Z`,
            references: [],
            iCalUID,
            location: "integrations:daily",
            attendees: [attendeeUser],
            responses: { name: attendeeUser.name, email: attendeeUser.email, guests: [] },
            userPrimaryEmail: organizer.email,
          },
        ],
        organizer,
        apps: [TestData.apps["daily-video"]],
      })
    );

    mockSuccessfulVideoMeetingCreation({
      metadataLookupKey: "dailyvideo",
    });

    const ctx = {
      user: {
        id: organizer.id,
        name: organizer.name,
        timeZone: organizer.timeZone,
        username: organizer.username,
      } as NonNullable<TrpcSessionUser>,
    };

    const res = await confirmHandler({
      ctx,
      input: { bookingId: 101, confirmed: true, reason: "" },
    });

    expect(res?.status).toBe(BookingStatus.ACCEPTED);
    // expectWorkflowToBeTriggered({ emailsToReceive: [organizer.email], emails });
  });

  test("should trigger BOOKING_REJECTED workflow when booking is rejected", async ({ emails }) => {
    const attendeeUser = getOrganizer({
      email: "test@example.com",
      name: "test name",
      id: 102,
      schedules: [TestData.schedules.IstWorkHours],
    });

    const organizer = getOrganizer({
      name: "Organizer",
      email: "organizer@example.com",
      id: 101,
      schedules: [TestData.schedules.IstWorkHours],
    });

    const uidOfBooking = "n5Wv3eHgconAED2j4gcVhP";
    const iCalUID = `${uidOfBooking}@Cal.diy`;

    const { dateString: plus1DateString } = getDate({ dateIncrement: 1 });

    await createBookingScenario(
      getScenarioData({
        workflows: [
          {
            userId: organizer.id,
            trigger: "NEW_EVENT",
            action: "EMAIL_HOST",
            template: "REMINDER",
            activeOn: [1],
          },
        ],
        eventTypes: [
          {
            id: 1,
            slotInterval: 15,
            length: 15,
            locations: [],
            users: [
              {
                id: 101,
              },
            ],
          },
        ],
        bookings: [
          {
            id: 101,
            uid: uidOfBooking,
            eventTypeId: 1,
            status: BookingStatus.PENDING,
            startTime: `${plus1DateString}T05:00:00.000Z`,
            endTime: `${plus1DateString}T05:15:00.000Z`,
            references: [],
            iCalUID,
            location: "integrations:daily",
            attendees: [attendeeUser],
            responses: { name: attendeeUser.name, email: attendeeUser.email, guests: [] },
            userPrimaryEmail: organizer.email,
          },
        ],
        organizer,
        apps: [TestData.apps["daily-video"]],
      })
    );

    mockSuccessfulVideoMeetingCreation({
      metadataLookupKey: "dailyvideo",
    });

    const ctx = {
      user: {
        id: organizer.id,
        name: organizer.name,
        timeZone: organizer.timeZone,
        username: organizer.username,
      } as NonNullable<TrpcSessionUser>,
    };

    const res = await confirmHandler({
      ctx,
      input: { bookingId: 101, confirmed: false, reason: "Testing rejection" },
    });

    expect(res?.status).toBe(BookingStatus.REJECTED);
    // expectWorkflowToBeTriggered({ emailsToReceive: [organizer.email], emails });
  });
});

describe("confirmHandler - reschedule request for a confirmed booking", () => {
  const originalUid = "original-booking-uid";
  const withdrawnUid = "withdrawn-request-uid";
  const requestUid = "reschedule-request-uid";

  setupAndTeardown();

  async function setup({
    originalStatus = "ACCEPTED",
    requestStatus = "PENDING",
    withWithdrawnRequest = false,
    recurringEventId = undefined,
    unpaid = false,
  } = {}) {
    const scenario = await import("@calcom/testing/lib/bookingScenario/bookingScenario");
    const organizer = scenario.getOrganizer({
      name: "Organizer",
      email: "organizer@example.com",
      id: 101,
      schedules: [scenario.TestData.schedules.IstWorkHours],
      credentials: [scenario.getGoogleCalendarCredential()],
      selectedCalendars: [scenario.TestData.selectedCalendars.google],
    });
    const { dateString } = scenario.getDate({ dateIncrement: 1 });
    const booking = (id, uid, status, hour, extra = {}) => ({
      id,
      uid,
      eventTypeId: 1,
      userId: organizer.id,
      status,
      startTime: `${dateString}T0${hour}:00:00.000Z`,
      endTime: `${dateString}T0${hour}:15:00.000Z`,
      attendees: [{ email: "booker@example.com", name: "Booker", timeZone: "Asia/Kolkata" }],
      references: [],
      recurringEventId,
      ...extra,
    });

    await scenario.createBookingScenario(
      scenario.getScenarioData({
        eventTypes: [
          { id: 1, slotInterval: 15, length: 15, requiresConfirmation: true, users: [{ id: organizer.id }] },
        ],
        bookings: [
          booking(1, originalUid, originalStatus, 5, {
            references: [
              scenario.getMockBookingReference({
                type: "google_calendar",
                uid: "ORIGINAL_EVENT_ID",
                externalCalendarId: "MOCK_EXTERNAL_CALENDAR_ID",
                credentialId: 1,
              }),
            ],
          }),
          ...(withWithdrawnRequest
            ? [booking(2, withdrawnUid, "CANCELLED", 6, { fromReschedule: originalUid })]
            : []),
          booking(3, requestUid, requestStatus, 4, {
            fromReschedule: originalUid,
          }),
          // Another occurrence of the same series, which the request doesn't concern
          ...(recurringEventId ? [booking(4, "sibling-booking-uid", "ACCEPTED", 7)] : []),
        ],
        organizer,
        apps: [scenario.TestData.apps["google-calendar"]],
      })
    );
    const calendarMock = await scenario.mockCalendarToHaveNoBusySlots("googlecalendar", {
      create: { uid: "NEW_EVENT_ID" },
    });

    const prismaMock = (await import("@calcom/testing/lib/__mocks__/prisma")).default;
    if (unpaid) {
      await prismaMock.payment.create({
        data: {
          uid: "unpaid-payment",
          bookingId: 3,
          amount: 100,
          fee: 0,
          currency: "usd",
          success: false,
          refunded: false,
          data: {},
          externalId: "unpaid-payment",
          appId: null,
        },
      });
    }

    const { confirmHandler } = await import("./confirm.handler");
    const respond = (confirmed) =>
      confirmHandler({
        ctx: { user: { id: organizer.id, uuid: "uuid", role: "USER" }, traceContext: {} },
        input: { bookingId: 3, confirmed, reason: "", emailsEnabled: false, recurringEventId },
      });

    const find = (uid) => prismaMock.booking.findUnique({ where: { uid } });

    return { respond, find, calendarMock };
  }

  test("keeps the original confirmed when the request is rejected", async () => {
    const { respond, find, calendarMock } = await setup();

    await respond(false);

    expect((await find(originalUid))?.status).toBe("ACCEPTED");
    expect((await find(requestUid))?.status).toBe("REJECTED");
    expect(calendarMock.deleteEventCalls).toHaveLength(0);
  });

  test("replaces the original when the request is accepted", async () => {
    const { respond, find, calendarMock } = await setup();

    await respond(true);

    expect(await find(originalUid)).toEqual(
      expect.objectContaining({ status: "CANCELLED", rescheduled: true, rescheduledBy: "booker@example.com" })
    );
    expect((await find(requestUid))?.status).toBe("ACCEPTED");
    const deletedEventIds = new Set(calendarMock.deleteEventCalls.map((call) => call.args.uid));
    expect([...deletedEventIds]).toEqual(["ORIGINAL_EVENT_ID"]);
  });

  test("replaces the original when an earlier request was withdrawn", async () => {
    const { respond, find } = await setup({ withWithdrawnRequest: true });

    await respond(true);

    expect((await find(originalUid))?.status).toBe("CANCELLED");
    expect((await find(requestUid))?.status).toBe("ACCEPTED");
    const { BookingRepository } = await import("@calcom/features/bookings/repositories/BookingRepository");
    const prisma = (await import("@calcom/prisma")).default;
    const rescheduledTo = await new BookingRepository(prisma).findRescheduledToBooking({
      bookingUid: originalUid,
    });
    expect(rescheduledTo?.uid).toBe(requestUid);
  });

  test("does not accept a request for a meeting that was cancelled in the meantime", async () => {
    const { respond, find } = await setup({ originalStatus: "CANCELLED" });

    await expect(respond(true)).rejects.toThrow("already been cancelled or rescheduled");

    expect((await find(requestUid))?.status).toBe("PENDING");
  });

  test.each([
    true,
    false,
  ])("ignores an old link for a withdrawn request (confirmed: %s)", async (confirmed) => {
    const { respond, find } = await setup({ requestStatus: "CANCELLED" });

    await expect(respond(confirmed)).rejects.toThrow("no longer pending");

    expect((await find(originalUid))?.status).toBe("ACCEPTED");
    expect((await find(requestUid))?.status).toBe("CANCELLED");
  });

  test("does not accept a request while its payment is pending", async () => {
    const { respond, find } = await setup({ unpaid: true });

    await expect(respond(true)).rejects.toThrow("Payment for this reschedule request is pending");

    expect((await find(originalUid))?.status).toBe("ACCEPTED");
    expect((await find(requestUid))?.status).toBe("PENDING");
  });

  test.each([true, false])("leaves the rest of a series alone (confirmed: %s)", async (confirmed) => {
    const { respond, find } = await setup({ recurringEventId: "series-1" });

    await respond(confirmed);

    expect((await find(originalUid))?.status).toBe(confirmed ? "CANCELLED" : "ACCEPTED");
    expect((await find(requestUid))?.status).toBe(confirmed ? "ACCEPTED" : "REJECTED");
    expect((await find("sibling-booking-uid"))?.status).toBe("ACCEPTED");
  });
});
