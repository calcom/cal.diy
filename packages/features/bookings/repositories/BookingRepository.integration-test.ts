import { prisma } from "@calcom/prisma";
import { BookingStatus } from "@calcom/prisma/enums";
import { afterAll, describe, expect, it } from "vitest";
import { BookingRepository } from "./BookingRepository";

describe("BookingRepository (Integration)", () => {
  const originalBookingUid = `rescheduled-to-${Date.now()}`;

  const createReplacement = (status: BookingStatus): Promise<{ uid: string }> =>
    prisma.booking.create({
      data: {
        uid: `${originalBookingUid}-${status}`,
        title: originalBookingUid,
        fromReschedule: originalBookingUid,
        status,
        startTime: new Date(),
        endTime: new Date(),
      },
      select: { uid: true },
    });

  afterAll(async () => {
    await prisma.booking.deleteMany({ where: { fromReschedule: originalBookingUid } });
  });

  it("should find the latest replacement when an earlier one was rejected", async () => {
    await createReplacement(BookingStatus.REJECTED);
    const latestReplacement = await createReplacement(BookingStatus.ACCEPTED);

    const replacement = await new BookingRepository(prisma).findRescheduledToBooking({
      bookingUid: originalBookingUid,
    });

    expect(replacement).toEqual(latestReplacement);
  });
});
