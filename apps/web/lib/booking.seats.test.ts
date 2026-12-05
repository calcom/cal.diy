import { describe, expect, it, vi } from "vitest";

vi.mock("@calcom/prisma", () => ({
  prisma: {
    bookingSeat: {
      findUnique: vi.fn(),
    },
  },
}));

import { handleSeatsEventTypeOnBooking } from "./booking";

describe("handleSeatsEventTypeOnBooking", () => {
  it("leaves legacy bookings without seat rows unchanged", async () => {
    const bookingInfo = {
      description: "Legacy pending booking",
      responses: { name: "Ada", email: "ada@example.com" },
      attendees: [{ name: "Ada", email: "ada@example.com", phoneNumber: null }],
      seatsReferences: [] as { referenceUid: string }[],
    };

    const result = await handleSeatsEventTypeOnBooking(
      {
        seatsPerTimeSlot: 5,
        seatsShowAttendees: false,
        seatsShowAvailabilityCount: true,
      },
      bookingInfo,
      undefined,
      true
    );

    expect(result.responses).toEqual({ name: "Ada", email: "ada@example.com" });
    expect(result.attendees).toEqual([{ name: "Ada", email: "ada@example.com", phoneNumber: null }]);
    expect(result.description).toBe("Legacy pending booking");
  });
});
