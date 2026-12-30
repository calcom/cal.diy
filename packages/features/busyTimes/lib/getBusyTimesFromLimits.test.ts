import dayjs from "@calcom/dayjs";
import LimitManager from "@calcom/lib/intervalLimits/limitManager";
import { describe, expect, it } from "vitest";
import { getBusyTimesFromBookingLimits } from "./getBusyTimesFromLimits";

describe("getBusyTimesFromBookingLimits", () => {
  it("blocks full local days after America/New_York fall back when timeZone is provided", async () => {
    const limitManager = new LimitManager();

    await getBusyTimesFromBookingLimits({
      bookings: [
        {
          start: new Date("2027-11-07T15:00:00.000Z"),
          end: new Date("2027-11-07T15:30:00.000Z"),
          title: "Nov 7 booking",
          source: "test",
        },
        {
          start: new Date("2027-11-08T15:00:00.000Z"),
          end: new Date("2027-11-08T15:30:00.000Z"),
          title: "Nov 8 booking",
          source: "test",
        },
        {
          start: new Date("2027-11-09T15:00:00.000Z"),
          end: new Date("2027-11-09T15:30:00.000Z"),
          title: "Nov 9 booking",
          source: "test",
        },
      ],
      bookingLimits: { PER_DAY: 1 },
      dateFrom: dayjs("2027-11-07T04:00:00.000Z"),
      dateTo: dayjs("2027-11-10T04:59:59.000Z"),
      limitManager,
      timeZone: "America/New_York",
    });

    expect(limitManager.getBusyTimes().map(({ start, end }) => ({ start, end }))).toEqual([
      {
        start: "2027-11-07T04:00:00.000Z",
        end: "2027-11-08T04:59:59.999Z",
      },
      {
        start: "2027-11-08T05:00:00.000Z",
        end: "2027-11-09T04:59:59.999Z",
      },
      {
        start: "2027-11-09T05:00:00.000Z",
        end: "2027-11-10T04:59:59.999Z",
      },
    ]);
  });
});
