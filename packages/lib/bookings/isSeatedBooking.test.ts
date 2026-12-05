import { describe, expect, it } from "vitest";
import { isSeatedBooking } from "./isSeatedBooking";

describe("isSeatedBooking", () => {
  it("is false when the event type has no seats", () => {
    expect(isSeatedBooking(null, 0)).toBe(false);
    expect(isSeatedBooking(undefined, 3)).toBe(false);
    expect(isSeatedBooking(0, 1)).toBe(false);
  });

  it("is false for legacy bookings after seats were enabled later", () => {
    expect(isSeatedBooking(5, 0)).toBe(false);
    expect(isSeatedBooking(5, null)).toBe(false);
    expect(isSeatedBooking(5, undefined)).toBe(false);
  });

  it("is true only when seats are enabled and the booking has seat rows", () => {
    expect(isSeatedBooking(5, 1)).toBe(true);
    expect(isSeatedBooking(2, 2)).toBe(true);
  });
});
