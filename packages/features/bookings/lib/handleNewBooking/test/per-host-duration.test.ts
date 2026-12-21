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
import { ErrorCode } from "@calcom/lib/errorCodes";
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
                  credentialId: 1,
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

    test("Finding B: keeps explicit booker-selected duration over round-robin host override", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const hostA = makeHostUser(101, "Host A", "host-a@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 15,
              schedulingType: SchedulingType.ROUND_ROBIN,
              length: 30,
              metadata: { multipleDuration: [15, 30, 45] },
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
            end: `${dateString}T09:15:00.000Z`,
            eventTypeId: 1,
            responses: {
              email: booker.email,
              name: booker.name,
              location: { optionValue: "", value: BookingLocations.CalVideo },
            },
          },
        }),
      });

      expect(createdBooking.endTime).toEqual(new Date(`${dateString}T09:15:00.000Z`));
      await expectBookingToBeInDatabase({
        uid: createdBooking.uid,
        startTime: new Date(`${dateString}T09:00:00.000Z`),
        endTime: new Date(`${dateString}T09:15:00.000Z`),
      });
    });

    test("Finding C: rejects booking when fixed host is 60m and round-robin host is busy during 09:30-10:00", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const fixedHost = makeHostUser(101, "Fixed Host", "fixed@example.com");
      const rrHost = makeHostUser(102, "RR Host", "rr@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 30,
              schedulingType: SchedulingType.ROUND_ROBIN,
              length: 30,
              users: [{ id: fixedHost.id }, { id: rrHost.id }],
              hosts: [
                { userId: fixedHost.id, isFixed: true, duration: 60 },
                { userId: rrHost.id, isFixed: false, duration: 30 },
              ],
              teamId: 10,
            },
          ],
          users: [fixedHost, rrHost],
          bookings: [
            {
              uid: "rr-host-second-half-busy",
              eventTypeId: 1,
              userId: rrHost.id,
              status: BookingStatus.ACCEPTED,
              startTime: `${dateString}T09:30:00.000Z`,
              endTime: `${dateString}T10:00:00.000Z`,
            },
          ],
          apps: [TestData.apps["google-calendar"], TestData.apps["daily-video"]],
        })
      );

      mockDefaultIntegrations();

      await expect(
        handleNewBooking({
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
        })
      ).rejects.toThrow();
    });

    test("Finding C: rejects two-group round-robin booking when shorter group host is busy during the resolved 60m interval", async () => {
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
              hostGroups: [
                { id: "group-1", name: "Group 1" },
                { id: "group-2", name: "Group 2" },
              ],
              users: [{ id: hostA.id }, { id: hostB.id }],
              hosts: [
                { userId: hostA.id, isFixed: false, groupId: "group-1", duration: 60 },
                { userId: hostB.id, isFixed: false, groupId: "group-2", duration: 30 },
              ],
              teamId: 10,
            },
          ],
          users: [hostA, hostB],
          bookings: [
            {
              uid: "group-2-host-second-half-busy",
              eventTypeId: 1,
              userId: hostB.id,
              status: BookingStatus.ACCEPTED,
              startTime: `${dateString}T09:30:00.000Z`,
              endTime: `${dateString}T10:00:00.000Z`,
            },
          ],
          apps: [TestData.apps["google-calendar"], TestData.apps["daily-video"]],
        })
      );

      mockDefaultIntegrations();

      await expect(
        handleNewBooking({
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
        })
      ).rejects.toThrow();
    });

    test("Finding D: rejects 60m host when restriction schedule only allows 09:00-09:30", async () => {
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
              restrictionSchedule: {
                create: {
                  name: "Only 09:00-09:30 UTC",
                  timeZone: "UTC",
                  availability: {
                    createMany: {
                      data: [
                        {
                          days: [0, 1, 2, 3, 4, 5, 6],
                          startTime: new Date("1970-01-01T09:00:00.000Z"),
                          endTime: new Date("1970-01-01T09:30:00.000Z"),
                          date: null,
                        },
                      ],
                    },
                  },
                  user: { connect: { id: hostA.id } },
                },
              },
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
              end: `${dateString}T09:30:00.000Z`,
              eventTypeId: 1,
              responses: {
                email: booker.email,
                name: booker.name,
                location: { optionValue: "", value: BookingLocations.CalVideo },
              },
            },
          }),
        })
      ).rejects.toThrow(ErrorCode.NoAvailableUsersFound);
    });

    test("Finding D: keeps 30m candidate when restriction schedule only allows 09:00-09:30 and another host is 60m", async () => {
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
              restrictionSchedule: {
                create: {
                  name: "Only 09:00-09:30 UTC",
                  timeZone: "UTC",
                  availability: {
                    createMany: {
                      data: [
                        {
                          days: [0, 1, 2, 3, 4, 5, 6],
                          startTime: new Date("1970-01-01T09:00:00.000Z"),
                          endTime: new Date("1970-01-01T09:30:00.000Z"),
                          date: null,
                        },
                      ],
                    },
                  },
                  user: { connect: { id: hostA.id } },
                },
              },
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

      expect(createdBooking.userId).toBe(hostB.id);
      expect(createdBooking.endTime).toEqual(new Date(`${dateString}T09:30:00.000Z`));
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

    test("Finding B: keeps explicit booker-selected duration over collective host overrides", async () => {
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
              slotInterval: 15,
              schedulingType: SchedulingType.COLLECTIVE,
              length: 30,
              metadata: { multipleDuration: [15, 30, 45] },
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
            end: `${dateString}T09:15:00.000Z`,
            eventTypeId: 1,
            responses: {
              email: booker.email,
              name: booker.name,
              location: { optionValue: "", value: BookingLocations.CalVideo },
            },
          },
        }),
      });

      expect(createdBooking.endTime).toEqual(new Date(`${dateString}T09:15:00.000Z`));
      await expectBookingToBeInDatabase({
        uid: createdBooking.uid,
        startTime: new Date(`${dateString}T09:00:00.000Z`),
        endTime: new Date(`${dateString}T09:15:00.000Z`),
      });
    });
  });

  describe("Null-override regression", () => {
    test("Step 5: fixed-only round-robin event with null duration keeps event default length", async () => {
      const handleNewBooking = getNewBookingHandler();
      const booker = getBooker({ email: "booker@example.com", name: "Booker" });
      const fixedHost = makeHostUser(101, "Fixed Host", "fixed@example.com");
      const { dateString } = getDate({ dateIncrement: 1 });

      await createBookingScenario(
        getScenarioData({
          eventTypes: [
            {
              id: 1,
              slotInterval: 30,
              schedulingType: SchedulingType.ROUND_ROBIN,
              length: 30,
              users: [{ id: fixedHost.id }],
              hosts: [{ userId: fixedHost.id, isFixed: true, duration: null }],
              teamId: 10,
            },
          ],
          organizer: fixedHost,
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

    test("Step 5: two-group round-robin event with null durations keeps event default length", async () => {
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
              hostGroups: [
                { id: "group-1", name: "Group 1" },
                { id: "group-2", name: "Group 2" },
              ],
              users: [{ id: hostA.id }, { id: hostB.id }],
              hosts: [
                { userId: hostA.id, isFixed: false, groupId: "group-1", duration: null },
                { userId: hostB.id, isFixed: false, groupId: "group-2", duration: null },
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
  });
});
