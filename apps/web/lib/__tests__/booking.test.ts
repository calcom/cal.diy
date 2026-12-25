import { beforeEach, describe, expect, it, vi } from "vitest";

const findUniqueSeat = vi.fn();

vi.mock("@calcom/prisma", () => ({
  default: {
    bookingSeat: {
      findUnique: (...args: unknown[]) => findUniqueSeat(...args),
    },
  },
}));

import { handleSeatsEventTypeOnBooking } from "../booking";

const seatedEventType = {
  seatsPerTimeSlot: 3,
  seatsShowAttendees: false,
  seatsShowAvailabilityCount: true,
};

const skySample = { name: "Sky Sample", email: "sky@example.com", phoneNumber: null };

describe("handleSeatsEventTypeOnBooking", () => {
  beforeEach(() => {
    findUniqueSeat.mockReset();
  });

  it("keeps the responses and attendees of a booking made before seats were turned on", async () => {
    const bookingInfo = {
      responses: { name: "Sky Sample", email: "sky@example.com" },
      attendees: [skySample],
      seatsReferences: [],
    };

    const result = await handleSeatsEventTypeOnBooking(seatedEventType, bookingInfo, undefined, true);

    expect(result.responses).toEqual({ name: "Sky Sample", email: "sky@example.com" });
    expect(result.attendees).toEqual([skySample]);
    expect(findUniqueSeat).not.toHaveBeenCalled();
  });

  it("keeps only the name and hides the attendees of a booking made before seats were turned on from a non-host", async () => {
    const bookingInfo = {
      responses: { name: "Sky Sample", email: "sky@example.com", guests: ["guest@example.com"] },
      attendees: [skySample],
      seatsReferences: [],
    };

    const result = await handleSeatsEventTypeOnBooking(seatedEventType, bookingInfo, undefined, false);

    expect(result.responses).toEqual({ name: "Sky Sample" });
    expect(result.attendees).toEqual([]);
  });

  it("shows the attendees of a booking made before seats were turned on to a non-host when attendees are shown", async () => {
    const bookingInfo = {
      responses: { name: "Sky Sample", email: "sky@example.com" },
      attendees: [skySample],
      seatsReferences: [],
    };

    const result = await handleSeatsEventTypeOnBooking(
      { ...seatedEventType, seatsShowAttendees: true },
      bookingInfo,
      undefined,
      false
    );

    expect(result.responses).toEqual({ name: "Sky Sample", email: "sky@example.com" });
    expect(result.attendees).toEqual([skySample]);
  });

  it("hides the legacy attendee from a non-host after a seat added to a pre-seat booking is cancelled", async () => {
    const bookingInfo = {
      responses: { name: "Sky Sample", email: "sky@example.com" },
      attendees: [skySample],
      seatsReferences: [],
    };

    findUniqueSeat.mockResolvedValue(null);

    const result = await handleSeatsEventTypeOnBooking(seatedEventType, bookingInfo, "cancelled-seat", false);

    expect(result.responses).toEqual({ name: "Sky Sample" });
    expect(result.attendees).toEqual([]);
  });

  it("clears the responses of a seated booking viewed without a seat reference", async () => {
    const bookingInfo = {
      responses: { name: "First Seat", email: "first@example.com" },
      attendees: [{ name: "First Seat", email: "first@example.com", phoneNumber: null }],
      seatsReferences: [{ referenceUid: "seat-1" }],
    };

    const result = await handleSeatsEventTypeOnBooking(seatedEventType, bookingInfo, undefined, true);

    expect(result.responses).toEqual({});
    expect(findUniqueSeat).not.toHaveBeenCalled();
  });

  it("uses the seat's own responses and hides other attendees from a seat holder", async () => {
    const secondSeat = { name: "Second Seat", email: "second@example.com", phoneNumber: null };
    findUniqueSeat.mockResolvedValue({
      id: 2,
      bookingId: 1,
      attendeeId: 2,
      referenceUid: "seat-2",
      attendee: secondSeat,
      data: { description: "seat notes", responses: { name: "Second Seat", email: "second@example.com" } },
    });
    const bookingInfo = {
      responses: { name: "First Seat", email: "first@example.com" },
      attendees: [{ name: "First Seat", email: "first@example.com", phoneNumber: null }, secondSeat],
      seatsReferences: [{ referenceUid: "seat-1" }, { referenceUid: "seat-2" }],
    };

    const result = await handleSeatsEventTypeOnBooking(seatedEventType, bookingInfo, "seat-2", false);

    expect(result.responses).toEqual({ name: "Second Seat", email: "second@example.com" });
    expect(result.description).toBe("seat notes");
    expect(result.attendees).toEqual([secondSeat]);
  });
});
