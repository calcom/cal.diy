import dayjs from "@calcom/dayjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import LimitManager from "../limitManager";
import { getPeriodStartDatesBetween } from "./getPeriodStartDatesBetween";

describe("getPeriodStartDatesBetween", () => {
  it("starts each day at midnight after the clocks go back in America/New_York", () => {
    const starts = getPeriodStartDatesBetween(
      dayjs("2027-11-05T04:00:00Z"),
      dayjs("2027-11-10T04:59:59Z"),
      "day",
      "America/New_York"
    );

    expect(starts.map((start) => start.toISOString())).toEqual([
      "2027-11-05T04:00:00.000Z",
      "2027-11-06T04:00:00.000Z",
      "2027-11-07T04:00:00.000Z",
      "2027-11-08T05:00:00.000Z",
      "2027-11-09T05:00:00.000Z",
    ]);
  });

  it("starts each day at midnight across spring forward in America/New_York", () => {
    const starts = getPeriodStartDatesBetween(
      dayjs("2027-03-12T05:00:00Z"),
      dayjs("2027-03-17T03:59:59Z"),
      "day",
      "America/New_York"
    );

    expect(starts.map((start) => start.toISOString())).toEqual([
      "2027-03-12T05:00:00.000Z",
      "2027-03-13T05:00:00.000Z",
      "2027-03-14T05:00:00.000Z",
      "2027-03-15T04:00:00.000Z",
      "2027-03-16T04:00:00.000Z",
    ]);
  });

  it("returns every day at local midnight for America/Los_Angeles across fall back month", () => {
    const starts = getPeriodStartDatesBetween(
      dayjs("2027-11-01T07:00:00Z"),
      dayjs("2027-12-01T07:59:59Z"),
      "day",
      "America/Los_Angeles"
    );

    expect(starts).toHaveLength(30);
    expect(starts[0].toISOString()).toBe("2027-11-01T07:00:00.000Z");
    expect(starts[6].toISOString()).toBe("2027-11-07T07:00:00.000Z");
    expect(starts[7].toISOString()).toBe("2027-11-08T08:00:00.000Z");
    expect(starts[29].toISOString()).toBe("2027-11-30T08:00:00.000Z");
  });

  it("handles Europe/London fall back and spring forward without GMT offset drift", () => {
    const fallBack = getPeriodStartDatesBetween(
      dayjs("2027-10-30T00:00:00Z"),
      dayjs("2027-11-02T23:59:59Z"),
      "day",
      "Europe/London"
    );
    expect(fallBack.map((start) => start.toISOString())).toEqual([
      "2027-10-29T23:00:00.000Z",
      "2027-10-30T23:00:00.000Z",
      "2027-11-01T00:00:00.000Z",
      "2027-11-02T00:00:00.000Z",
    ]);

    const springForward = getPeriodStartDatesBetween(
      dayjs("2027-03-27T00:00:00Z"),
      dayjs("2027-03-30T22:59:59Z"),
      "day",
      "Europe/London"
    );
    expect(springForward.map((start) => start.toISOString())).toEqual([
      "2027-03-27T00:00:00.000Z",
      "2027-03-28T00:00:00.000Z",
      "2027-03-28T23:00:00.000Z",
      "2027-03-29T23:00:00.000Z",
    ]);
  });

  it("handles southern hemisphere DST transitions in Australia/Sydney", () => {
    const springForward = getPeriodStartDatesBetween(
      dayjs("2027-10-01T14:00:00Z"),
      dayjs("2027-10-05T12:59:59Z"),
      "day",
      "Australia/Sydney"
    );
    expect(springForward.map((start) => start.toISOString())).toEqual([
      "2027-10-01T14:00:00.000Z",
      "2027-10-02T14:00:00.000Z",
      "2027-10-03T13:00:00.000Z",
      "2027-10-04T13:00:00.000Z",
    ]);

    const fallBack = getPeriodStartDatesBetween(
      dayjs("2027-04-02T13:00:00Z"),
      dayjs("2027-04-06T13:59:59Z"),
      "day",
      "Australia/Sydney"
    );
    expect(fallBack.map((start) => start.toISOString())).toEqual([
      "2027-04-02T13:00:00.000Z",
      "2027-04-03T13:00:00.000Z",
      "2027-04-04T14:00:00.000Z",
      "2027-04-05T14:00:00.000Z",
    ]);
  });

  it("does not carry a shifted hour into subsequent days after a midnight spring forward", () => {
    const starts = getPeriodStartDatesBetween(
      dayjs("2027-03-13T05:00:00Z"),
      dayjs("2027-03-16T03:59:59Z"),
      "day",
      "America/Havana"
    );

    expect(starts.map((start) => start.toISOString())).toEqual([
      "2027-03-13T05:00:00.000Z",
      "2027-03-14T05:00:00.000Z",
      "2027-03-15T04:00:00.000Z",
    ]);
  });

  it("does not roll back to the previous day when starting on a midnight spring-forward day", () => {
    const beirutWeek = getPeriodStartDatesBetween(
      dayjs("2027-03-28T10:00:00Z"),
      dayjs("2027-04-05T20:59:59Z"),
      "week",
      "Asia/Beirut"
    );
    expect(beirutWeek.map((start) => start.toISOString())).toEqual([
      "2027-03-27T22:00:00.000Z",
      "2027-04-03T21:00:00.000Z",
    ]);

    const beirutDay = getPeriodStartDatesBetween(
      dayjs("2027-03-28T10:00:00Z"),
      dayjs("2027-03-29T20:59:59Z"),
      "day",
      "Asia/Beirut"
    );
    expect(beirutDay.map((start) => start.toISOString())).toEqual([
      "2027-03-27T22:00:00.000Z",
      "2027-03-28T21:00:00.000Z",
    ]);

    const cairoDay = getPeriodStartDatesBetween(
      dayjs("2027-04-30T10:00:00Z"),
      dayjs("2027-05-02T20:59:59Z"),
      "day",
      "Africa/Cairo"
    );
    expect(cairoDay.map((start) => start.toISOString())).toEqual([
      "2027-04-29T22:00:00.000Z",
      "2027-04-30T21:00:00.000Z",
      "2027-05-01T21:00:00.000Z",
    ]);

    const santiagoWeek = getPeriodStartDatesBetween(
      dayjs("2027-09-05T10:00:00Z"),
      dayjs("2027-09-12T20:59:59Z"),
      "week",
      "America/Santiago"
    );
    expect(santiagoWeek.map((start) => start.toISOString())).toEqual([
      "2027-09-05T04:00:00.000Z",
      "2027-09-12T03:00:00.000Z",
    ]);

    const manager = new LimitManager();
    manager.addBusyTime({
      start: beirutDay[0],
      unit: "day",
      timeZone: "Asia/Beirut",
      title: "busy_time.event_booking_limit",
      source: "test",
    });
    expect(manager.getBusyTimes()).toEqual([
      {
        start: "2027-03-27T22:00:00.000Z",
        end: "2027-03-28T20:59:59.999Z",
        title: "busy_time.event_booking_limit",
        source: "test",
      },
    ]);
    expect(manager.isAlreadyBusy(beirutDay[0], "day", "Asia/Beirut")).toBe(true);
    expect(manager.isAlreadyBusy(beirutDay[1], "day", "Asia/Beirut")).toBe(false);
    expect(beirutDay[0].tz("Asia/Beirut").toISOString()).toBe("2027-03-27T22:00:00.000Z");
  });

  it("starts week, month, and year periods at local midnight across DST", () => {
    const weeks = getPeriodStartDatesBetween(
      dayjs("2027-10-30T04:00:00Z"),
      dayjs("2027-11-20T04:59:59Z"),
      "week",
      "America/New_York"
    );
    expect(weeks.map((start) => start.toISOString())).toEqual([
      "2027-10-24T04:00:00.000Z",
      "2027-10-31T04:00:00.000Z",
      "2027-11-07T04:00:00.000Z",
      "2027-11-14T05:00:00.000Z",
    ]);

    const months = getPeriodStartDatesBetween(
      dayjs("2027-10-15T04:00:00Z"),
      dayjs("2027-12-15T04:59:59Z"),
      "month",
      "America/New_York"
    );
    expect(months.map((start) => start.toISOString())).toEqual([
      "2027-10-01T04:00:00.000Z",
      "2027-11-01T04:00:00.000Z",
      "2027-12-01T05:00:00.000Z",
    ]);

    const years = getPeriodStartDatesBetween(
      dayjs("2027-01-01T05:00:00Z"),
      dayjs("2028-12-31T04:59:59Z"),
      "year",
      "America/New_York"
    );
    expect(years.map((start) => start.toISOString())).toEqual([
      "2027-01-01T05:00:00.000Z",
      "2028-01-01T05:00:00.000Z",
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
    dayjs.tz.setDefault(undefined);
  });

  it("selects the first occurrence of an ambiguous midnight regardless of current clock", () => {
    for (const now of ["2027-07-15T12:00:00Z", "2027-12-15T12:00:00Z"]) {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(now));

      const singleDay = getPeriodStartDatesBetween(
        dayjs("2027-11-07T04:00:00Z"),
        dayjs("2027-11-08T04:59:59Z"),
        "day",
        "America/Havana"
      );
      expect(singleDay.map((start) => start.toISOString())).toEqual(["2027-11-07T04:00:00.000Z"]);

      const twoDays = getPeriodStartDatesBetween(
        dayjs("2027-11-07T04:00:00Z"),
        dayjs("2027-11-09T04:59:59Z"),
        "day",
        "America/Havana"
      );
      expect(twoDays.map((start) => start.toISOString())).toEqual([
        "2027-11-07T04:00:00.000Z",
        "2027-11-08T05:00:00.000Z",
      ]);

      vi.useRealTimers();
    }
  });

  it("preserves timestamps across clone(), add(0, 'day'), isSame(), endOf(), and default tz()", () => {
    const nyStarts = getPeriodStartDatesBetween(
      dayjs("2027-11-08T05:00:00Z"),
      dayjs("2027-11-08T23:00:00Z"),
      "day",
      "America/New_York"
    );
    const nyStart = nyStarts[0];

    expect(nyStart.toISOString()).toBe("2027-11-08T05:00:00.000Z");
    expect(nyStart.clone().toISOString()).toBe("2027-11-08T05:00:00.000Z");
    expect(nyStart.add(0, "day").toISOString()).toBe("2027-11-08T05:00:00.000Z");
    expect(nyStart.isSame(nyStart)).toBe(true);
    expect(nyStart.isSame(nyStart.clone())).toBe(true);
    expect(nyStart.endOf("hour").format("YYYY-MM-DD HH:mm:ss")).toBe("2027-11-08 00:59:59");
    expect(nyStart.endOf("d").format("YYYY-MM-DD HH:mm:ss")).toBe("2027-11-08 23:59:59");

    dayjs.tz.setDefault("Asia/Tokyo");
    expect(nyStart.tz().format()).toBe("2027-11-08T14:00:00+09:00");
    expect(nyStart.tz().toISOString()).toBe("2027-11-08T05:00:00.000Z");
    dayjs.tz.setDefault(undefined);

    const beirutDay = getPeriodStartDatesBetween(
      dayjs("2027-03-28T10:00:00Z"),
      dayjs("2027-03-28T20:00:00Z"),
      "day",
      "Asia/Beirut"
    );
    expect(beirutDay[0].toISOString()).toBe("2027-03-27T22:00:00.000Z");
    expect(beirutDay[0].clone().toISOString()).toBe("2027-03-27T22:00:00.000Z");
    expect(beirutDay[0].add(0, "day").toISOString()).toBe("2027-03-27T22:00:00.000Z");
    expect(beirutDay[0].isSame(beirutDay[0])).toBe(true);
  });

  it("preserves existing behavior when no timeZone is provided", () => {
    const starts = getPeriodStartDatesBetween(
      dayjs("2027-11-05T12:00:00"),
      dayjs("2027-11-08T12:00:00"),
      "day"
    );

    expect(starts.map((start) => start.format("YYYY-MM-DD HH:mm"))).toEqual([
      "2027-11-05 00:00",
      "2027-11-06 00:00",
      "2027-11-07 00:00",
      "2027-11-08 00:00",
    ]);
  });
});
