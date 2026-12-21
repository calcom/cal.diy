import { describe, expect, it } from "vitest";
import { getBookedDurationForReschedule } from "./getBookedDurationForReschedule";

const startTime = new Date("2027-03-03T11:00:00.000Z");

function minutesAfterStart(minutes: number): Date {
  return new Date(startTime.getTime() + minutes * 60 * 1000);
}

describe("getBookedDurationForReschedule", () => {
  it("returns the booked duration when it is one of the event type's durations", () => {
    expect(
      getBookedDurationForReschedule({
        startTime,
        endTime: minutesAfterStart(60),
        eventTypeMetadata: { multipleDuration: [30, 60] },
      })
    ).toBe(60);
  });

  it("returns null when the event type has a single duration", () => {
    expect(
      getBookedDurationForReschedule({
        startTime,
        endTime: minutesAfterStart(60),
        eventTypeMetadata: {},
      })
    ).toBeNull();

    expect(
      getBookedDurationForReschedule({
        startTime,
        endTime: minutesAfterStart(60),
        eventTypeMetadata: null,
      })
    ).toBeNull();
  });

  it("returns null when the booked duration is no longer offered", () => {
    expect(
      getBookedDurationForReschedule({
        startTime,
        endTime: minutesAfterStart(45),
        eventTypeMetadata: { multipleDuration: [30, 60] },
      })
    ).toBeNull();
  });

  it("returns null when the metadata cannot be parsed", () => {
    expect(
      getBookedDurationForReschedule({
        startTime,
        endTime: minutesAfterStart(60),
        eventTypeMetadata: { multipleDuration: "60" },
      })
    ).toBeNull();
  });
});
