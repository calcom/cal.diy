import {
  BookingLocations,
  createBookingScenario,
  getBooker,
  getDate,
  getGoogleCalendarCredential,
  getMockBookingReference,
  getOrganizer,
  getScenarioData,
  mockCalendarToHaveNoBusySlots,
  mockSuccessfulVideoMeetingCreation,
  TestData,
  Timezones,
} from "@calcom/testing/lib/bookingScenario/bookingScenario";
import { BookingStatus, SchedulingType } from "@calcom/prisma/enums";
import { expectBookingToBeInDatabase } from "@calcom/testing/lib/bookingScenario/expects";
import { getMockRequestDataForBooking } from "@calcom/testing/lib/bookingScenario/getMockRequestDataForBooking";
import { setupAndTeardown } from "@calcom/testing/lib/bookingScenario/setupAndTeardown";
import { describe, expect, test } from "vitest";
import { getNewBookingHandler } from "./getNewBookingHandler";

describe("Per-Host Duration - handleNewBooking", () => {
  setupAndTeardown();

  const makeHostUser = (id: number, name: string, email: string) =>
    getOrganizer({
      id,
      name,
      email,
      defaultScheduleId: null,
      schedules: [{ ...TestData.schedules.IstWorkHours, id }],
      credentials: [getGoogleCalendarCredential()],
      selectedCalendars: [TestData.selectedCalendars.google],
      destinationCalendar: {
        integration: TestData.apps["google-calendar"].type,
        externalId: `${email}-cal`,
      },
    });

  const mockDefaultIntegrations = () => {
    mockSuccessfulVideoMeetingCreation({
      metadataLookupKey: "dailyvideo",
      videoMeetingData: {
        id: "MOCK_DAILY_ID",
        password: "MOCK_DAILY_PASS",
        url: "http://mock-dailyvideo.example.com/meeting-1",
      },
    });
    mockCalendarToHaveNoBusySlots("googlecalendar", {
      create: {
        id: "MOCKED_GOOGLE_CALENDAR_EVENT_ID",
        iCalUID: "MOCKED_GOOGLE_CALENDAR_ICS_ID",
      },
    });
  };

  describe("Round-Robin", () => {
    test("uses event type default duration when host duration is null", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const hostA = makeHostUser(101, "Host A", "host-a@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 30,
              schedulingType: SchedulingType.ROUND_ROBIN,
              length: 30,
              users: [{ id: hostA.id }],
              hosts: [{ userId: hostA.id, isFixed: false, duration: null }],
              teamId: 10,
            },
          ],
          organizer: hostA,
          apps: [TestData.apps["google-calendar"], TestData.apps["daily-video"]],
        })
      );

      mockDefaultIntegrations();

      const createdBooking = await handleNewBooking({
        bookingData: getMockRequestDataForBooking({
          data: {
            start: `${dateString}T09:00:00.000Z`,
            end: `${dateString}T09:30:00.000Z`,
            eventTypeId: 1,
            responses: {
              email: booker.email,
              name: booker.name,
              location: { optionValue: "", value: BookingLocations.CalVideo },
            },
          },
        }),
      });

      expect(createdBooking.endTime).toEqual(new Date(`${dateString}T09:30:00.000Z`));
      await expectBookingToBeInDatabase({
        uid: createdBooking.uid,
        startTime: new Date(`${dateString}T09:00:00.000Z`),
        endTime: new Date(`${dateString}T09:30:00.000Z`),
      });
    });

    test("uses assigned host duration override even when request sends event default end time", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const hostA = makeHostUser(101, "Host A", "host-a@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 30,
              schedulingType: SchedulingType.ROUND_ROBIN,
              length: 30,
              users: [{ id: hostA.id }],
              hosts: [{ userId: hostA.id, isFixed: false, duration: 60 }],
              teamId: 10,
            },
          ],
          organizer: hostA,
          apps: [TestData.apps["google-calendar"], TestData.apps["daily-video"]],
        })
      );

      mockDefaultIntegrations();

      const createdBooking = await handleNewBooking({
        bookingData: getMockRequestDataForBooking({
          data: {
            start: `${dateString}T09:00:00.000Z`,
            end: `${dateString}T09:30:00.000Z`,
            eventTypeId: 1,
            responses: {
              email: booker.email,
              name: booker.name,
              location: { optionValue: "", value: BookingLocations.CalVideo },
            },
          },
        }),
      });

      expect(createdBooking.endTime).toEqual(new Date(`${dateString}T10:00:00.000Z`));
      await expectBookingToBeInDatabase({
        uid: createdBooking.uid,
        startTime: new Date(`${dateString}T09:00:00.000Z`),
        endTime: new Date(`${dateString}T10:00:00.000Z`),
      });
    });

    test("skips 60m host blocked during second half-hour and assigns free 30m host", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const hostA = makeHostUser(101, "Host A", "host-a@example.com");
      const hostB = makeHostUser(102, "Host B", "host-b@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 30,
              schedulingType: SchedulingType.ROUND_ROBIN,
              length: 30,
              users: [{ id: hostA.id }, { id: hostB.id }],
              hosts: [
                { userId: hostA.id, isFixed: false, duration: 60 },
                { userId: hostB.id, isFixed: false, duration: 30 },
              ],
              teamId: 10,
            },
          ],
          users: [hostA, hostB],
          bookings: [
            {
              uid: "existing-host-a-busy",
              eventTypeId: 1,
              userId: hostA.id,
              status: BookingStatus.ACCEPTED,
              startTime: `${dateString}T09:30:00.000Z`,
              endTime: `${dateString}T10:00:00.000Z`,
            },
          ],
          apps: [TestData.apps["google-calendar"], TestData.apps["daily-video"]],
        })
      );

      mockDefaultIntegrations();

      const createdBooking = await handleNewBooking({
        bookingData: getMockRequestDataForBooking({
          data: {
            start: `${dateString}T09:00:00.000Z`,
            end: `${dateString}T09:30:00.000Z`,
            eventTypeId: 1,
            responses: {
              email: booker.email,
              name: booker.name,
              location: { optionValue: "", value: BookingLocations.CalVideo },
            },
          },
        }),
      });

      expect(createdBooking.userId).toBe(hostB.id);
      expect(createdBooking.endTime).toEqual(new Date(`${dateString}T09:30:00.000Z`));
      await expectBookingToBeInDatabase({
        uid: createdBooking.uid,
        userId: hostB.id,
        startTime: new Date(`${dateString}T09:00:00.000Z`),
        endTime: new Date(`${dateString}T09:30:00.000Z`),
      });
    });

    test("still rejects arbitrary booking duration not matching default or any host override", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const hostA = makeHostUser(101, "Host A", "host-a@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 30,
              schedulingType: SchedulingType.ROUND_ROBIN,
              length: 30,
              users: [{ id: hostA.id }],
              hosts: [{ userId: hostA.id, isFixed: false, duration: 60 }],
              teamId: 10,
            },
          ],
          organizer: hostA,
          apps: [TestData.apps["google-calendar"], TestData.apps["daily-video"]],
        })
      );

      mockDefaultIntegrations();

      await expect(
        handleNewBooking({
          bookingData: getMockRequestDataForBooking({
            data: {
              start: `${dateString}T09:00:00.000Z`,
              end: `${dateString}T09:45:00.000Z`,
              eventTypeId: 1,
              responses: {
                email: booker.email,
                name: booker.name,
                location: { optionValue: "", value: BookingLocations.CalVideo },
              },
            },
          }),
        })
      ).rejects.toThrow("Invalid event length");
    });

    test("uses newly assigned host duration when rescheduling to a different round-robin host", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const hostA = makeHostUser(101, "Host A", "host-a@example.com");
      const hostB = makeHostUser(102, "Host B", "host-b@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });
      const originalUid = "original-rr-booking-uid";

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 30,
              schedulingType: SchedulingType.ROUND_ROBIN,
              length: 30,
              users: [{ id: hostA.id }, { id: hostB.id }],
              hosts: [
                { userId: hostA.id, isFixed: false, duration: 30 },
                { userId: hostB.id, isFixed: false, duration: 60 },
              ],
              teamId: 10,
            },
          ],
          users: [hostA, hostB],
          bookings: [
            {
              uid: originalUid,
              eventTypeId: 1,
              userId: hostA.id,
              status: BookingStatus.ACCEPTED,
              startTime: `${dateString}T08:00:00.000Z`,
              endTime: `${dateString}T08:30:00.000Z`,
              attendees: [{ email: booker.email, timeZone: Timezones["+5:30"] }],
              references: [
                getMockBookingReference({
                  type: "google_calendar",
                  uid: "original-gcal-ref",
                  externalCalendarId: `${hostA.email}-cal`,
                }),
              ],
            },
            {
              uid: "host-a-blocker-at-new-slot",
              eventTypeId: 1,
              userId: hostA.id,
              status: BookingStatus.ACCEPTED,
              startTime: `${dateString}T10:00:00.000Z`,
              endTime: `${dateString}T10:30:00.000Z`,
            },
          ],
          apps: [TestData.apps["google-calendar"], TestData.apps["daily-video"]],
        })
      );

      mockDefaultIntegrations();

      const rescheduledBooking = await handleNewBooking({
        bookingData: getMockRequestDataForBooking({
          data: {
            rescheduleUid: originalUid,
            start: `${dateString}T10:00:00.000Z`,
            end: `${dateString}T10:30:00.000Z`,
            eventTypeId: 1,
            responses: {
              email: booker.email,
              name: booker.name,
              location: { optionValue: "", value: BookingLocations.CalVideo },
            },
          },
        }),
      });

      expect(rescheduledBooking.userId).toBe(hostB.id);
      expect(rescheduledBooking.endTime).toEqual(new Date(`${dateString}T11:00:00.000Z`));
      await expectBookingToBeInDatabase({
        uid: rescheduledBooking.uid,
        userId: hostB.id,
        startTime: new Date(`${dateString}T10:00:00.000Z`),
        endTime: new Date(`${dateString}T11:00:00.000Z`),
      });
      await expectBookingToBeInDatabase({
        uid: originalUid,
        status: BookingStatus.CANCELLED,
        rescheduled: true,
        startTime: new Date(`${dateString}T08:00:00.000Z`),
        endTime: new Date(`${dateString}T08:30:00.000Z`),
      });
    });
  });

  describe("Collective", () => {
    test("uses event type default duration when all collective hosts have null duration", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const hostA = makeHostUser(101, "Host A", "host-a@example.com");
      const hostB = makeHostUser(102, "Host B", "host-b@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 30,
              schedulingType: SchedulingType.COLLECTIVE,
              length: 30,
              users: [{ id: hostA.id }, { id: hostB.id }],
              hosts: [
                { userId: hostA.id, isFixed: true, duration: null },
                { userId: hostB.id, isFixed: true, duration: null },
              ],
              teamId: 10,
            },
          ],
          users: [hostA, hostB],
          apps: [TestData.apps["google-calendar"], TestData.apps["daily-video"]],
        })
      );

      mockDefaultIntegrations();

      const createdBooking = await handleNewBooking({
        bookingData: getMockRequestDataForBooking({
          data: {
            start: `${dateString}T09:00:00.000Z`,
            end: `${dateString}T09:30:00.000Z`,
            eventTypeId: 1,
            responses: {
              email: booker.email,
              name: booker.name,
              location: { optionValue: "", value: BookingLocations.CalVideo },
            },
          },
        }),
      });

      expect(createdBooking.endTime).toEqual(new Date(`${dateString}T09:30:00.000Z`));
      await expectBookingToBeInDatabase({
        uid: createdBooking.uid,
        startTime: new Date(`${dateString}T09:00:00.000Z`),
        endTime: new Date(`${dateString}T09:30:00.000Z`),
      });
    });

    test("uses max host duration across collective hosts", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const hostA = makeHostUser(101, "Host A", "host-a@example.com");
      const hostB = makeHostUser(102, "Host B", "host-b@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 30,
              schedulingType: SchedulingType.COLLECTIVE,
              length: 30,
              users: [{ id: hostA.id }, { id: hostB.id }],
              hosts: [
                { userId: hostA.id, isFixed: true, duration: 30 },
                { userId: hostB.id, isFixed: true, duration: 60 },
              ],
              teamId: 10,
            },
          ],
          users: [hostA, hostB],
          apps: [TestData.apps["google-calendar"], TestData.apps["daily-video"]],
        })
      );

      mockDefaultIntegrations();

      const createdBooking = await handleNewBooking({
        bookingData: getMockRequestDataForBooking({
          data: {
            start: `${dateString}T09:00:00.000Z`,
            end: `${dateString}T09:30:00.000Z`,
            eventTypeId: 1,
            responses: {
              email: booker.email,
              name: booker.name,
              location: { optionValue: "", value: BookingLocations.CalVideo },
            },
          },
        }),
      });

      expect(createdBooking.endTime).toEqual(new Date(`${dateString}T10:00:00.000Z`));
      await expectBookingToBeInDatabase({
        uid: createdBooking.uid,
        startTime: new Date(`${dateString}T09:00:00.000Z`),
        endTime: new Date(`${dateString}T10:00:00.000Z`),
      });
    });
  });
});
