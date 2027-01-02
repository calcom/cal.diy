import { ErrorCode } from "@calcom/lib/errorCodes";
import { prisma } from "@calcom/prisma";
import { BookingStatus } from "@calcom/prisma/enums";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getNewBookingHandler } from "./getNewBookingHandler";

describe("Reschedule race condition (Integration)", () => {
  const uniqueName = `reschedule-race-${Date.now()}`;
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  let userId: number;
  let eventTypeId: number;

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        email: `${uniqueName}@example.com`,
        username: uniqueName,
        timeZone: "UTC",
        schedules: {
          create: {
            name: "Working hours",
            timeZone: "UTC",
            availability: {
              create: {
                days: [0, 1, 2, 3, 4, 5, 6],
                startTime: new Date("1970-01-01T09:00:00.000Z"),
                endTime: new Date("1970-01-01T17:00:00.000Z"),
              },
            },
          },
        },
      },
      select: { id: true },
    });
    userId = user.id;

    const eventType = await prisma.eventType.create({
      data: { title: uniqueName, slug: uniqueName, length: 30, userId, users: { connect: { id: userId } } },
      select: { id: true },
    });
    eventTypeId = eventType.id;
  });

  afterAll(async () => {
    await prisma.availability.deleteMany({ where: { Schedule: { user: { username: uniqueName } } } });
    await prisma.user.deleteMany({ where: { username: uniqueName } });
  });

  it("should leave one live booking when a booking is rescheduled to two times at once", async () => {
    const originalBooking = await prisma.booking.create({
      data: {
        uid: uniqueName,
        title: uniqueName,
        user: { connect: { id: userId } },
        eventType: { connect: { id: eventTypeId } },
        status: BookingStatus.ACCEPTED,
        startTime: new Date(`${tomorrow}T10:00:00.000Z`),
        endTime: new Date(`${tomorrow}T10:30:00.000Z`),
        attendees: { create: { email: "booker@example.com", name: "Booker", timeZone: "UTC" } },
      },
      select: { uid: true },
    });

    const rescheduleRequests = ["11", "12"].map((hour) => ({
      eventTypeId,
      rescheduleUid: originalBooking.uid,
      start: `${tomorrow}T${hour}:00:00.000Z`,
      end: `${tomorrow}T${hour}:30:00.000Z`,
      timeZone: "UTC",
      language: "en",
      metadata: {},
      responses: { email: "booker@example.com", name: "Booker" },
    }));

    const results = await Promise.allSettled(
      rescheduleRequests.map((bookingData) => getNewBookingHandler()({ bookingData }))
    );

    expect(await prisma.booking.count({ where: { eventTypeId, status: BookingStatus.ACCEPTED } })).toBe(1);
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(results.find(({ status }) => status === "rejected")).toMatchObject({
      reason: { message: ErrorCode.CancelledBookingsCannotBeRescheduled },
    });
  });
});
