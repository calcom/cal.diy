import { describe, expect, it } from "vitest";
import {
  getReschedulingStartMs,
  withoutCurrentSlot,
  withoutCurrentSlotInSchedule,
} from "./currentBookingSlot";

const slot = (time: string) => ({ time });

describe("getReschedulingStartMs", () => {
  it("is null outside a reschedule", () => {
    expect(getReschedulingStartMs(null, "2026-12-04T18:00:00.000Z")).toBeNull();
    expect(getReschedulingStartMs("uid", null)).toBeNull();
    expect(getReschedulingStartMs("uid", "not a date")).toBeNull();
  });

  it("accepts the ISO string get-booking serializes and a Date", () => {
    const ms = Date.parse("2026-12-04T18:00:00.000Z");
    expect(getReschedulingStartMs("uid", "2026-12-04T18:00:00.000Z")).toBe(ms);
    expect(getReschedulingStartMs("uid", new Date(ms))).toBe(ms);
  });
});

describe("withoutCurrentSlot", () => {
  it("drops the slot at the same instant even when the ISO format differs", () => {
    const current = Date.parse("2026-12-04T18:00:00.000Z");
    const slots = [
      slot("2026-12-04T17:00:00Z"),
      slot("2026-12-04T11:00:00-07:00"),
      slot("2026-12-04T19:00:00Z"),
    ];
    expect(withoutCurrentSlot(slots, current).map((s) => s.time)).toEqual([
      "2026-12-04T17:00:00Z",
      "2026-12-04T19:00:00Z",
    ]);
  });

  it("returns the same list when not rescheduling", () => {
    const slots = [slot("2026-12-04T18:00:00Z")];
    expect(withoutCurrentSlot(slots, null)).toBe(slots);
  });
});

describe("withoutCurrentSlotInSchedule", () => {
  it("filters every day and keeps days that end up empty", () => {
    const schedule = {
      "2026-12-04": [slot("2026-12-04T18:00:00Z")],
      "2026-12-05": [slot("2026-12-05T18:00:00Z")],
    };
    expect(withoutCurrentSlotInSchedule(schedule, Date.parse("2026-12-04T18:00:00Z"))).toEqual({
      "2026-12-04": [],
      "2026-12-05": [slot("2026-12-05T18:00:00Z")],
    });
  });

  it("returns the input object when not rescheduling", () => {
    const schedule = { "2026-12-04": [slot("2026-12-04T18:00:00Z")] };
    expect(withoutCurrentSlotInSchedule(schedule, null)).toBe(schedule);
    expect(withoutCurrentSlotInSchedule(undefined, 1)).toBeUndefined();
  });
});
