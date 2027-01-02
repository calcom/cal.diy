import prismock from "@calcom/testing/lib/__mocks__/prisma";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { POST } from "../route";

const HOME_TIME_ZONE = "Europe/London";
const TRIP_TIME_ZONE = "Asia/Tokyo";

type Trip = { startDate: Date; endDate?: Date; timeZone?: string; prevTimeZone?: string };

const createHostWithTrip = async (currentTimeZone: string, trip: Trip): Promise<void> => {
  await prismock.user.create({
    data: { id: 1, email: "host@example.com", timeZone: currentTimeZone, defaultScheduleId: 1 },
  });
  await prismock.schedule.create({
    data: { id: 1, userId: 1, name: "Working hours", timeZone: currentTimeZone },
  });
  await prismock.travelSchedule.create({ data: { id: 1, userId: 1, timeZone: TRIP_TIME_ZONE, ...trip } });
};

const runCron = async (): Promise<unknown> => {
  const request = new NextRequest("http://localhost/api/cron/changeTimeZone", { method: "POST" });
  request.headers.set("authorization", "test-cron-key");
  const response = await POST(request, { params: Promise.resolve({}) });
  return response.json();
};

const expectHostTimeZone = async (timeZone: string): Promise<void> => {
  const query = { where: { id: 1 }, select: { timeZone: true } };
  expect(await prismock.user.findUnique(query)).toEqual({ timeZone });
  expect(await prismock.schedule.findUnique(query)).toEqual({ timeZone });
};

describe("/api/cron/changeTimeZone", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_API_KEY", "test-cron-key");
    vi.setSystemTime("2026-01-15T12:00:00Z");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("Trip without an end date", () => {
    test("should apply the trip's timezone and delete the trip once it has started", async () => {
      await createHostWithTrip(HOME_TIME_ZONE, { startDate: new Date("2026-01-15T00:00:00Z") });

      expect(await runCron()).toEqual({ timeZonesChanged: 1 });

      await expectHostTimeZone(TRIP_TIME_ZONE);
      expect(await prismock.travelSchedule.count()).toBe(0);
    });

    test("should keep the trip when it has not started", async () => {
      await createHostWithTrip(HOME_TIME_ZONE, { startDate: new Date("2026-01-16T00:00:00Z") });

      expect(await runCron()).toEqual({ timeZonesChanged: 0 });

      await expectHostTimeZone(HOME_TIME_ZONE);
      expect(await prismock.travelSchedule.count()).toBe(1);
    });

    test("should not apply the trip before midnight in the host's timezone", async () => {
      await createHostWithTrip("Australia/Sydney", { startDate: new Date("2026-01-16T00:00:00+11:00") });

      expect(await runCron()).toEqual({ timeZonesChanged: 0 });

      await expectHostTimeZone("Australia/Sydney");
      expect(await prismock.travelSchedule.count()).toBe(1);
    });

    test("should apply the trip from midnight in the host's timezone", async () => {
      await createHostWithTrip("America/Los_Angeles", { startDate: new Date("2026-01-15T00:00:00-08:00") });

      expect(await runCron()).toEqual({ timeZonesChanged: 1 });

      await expectHostTimeZone(TRIP_TIME_ZONE);
      expect(await prismock.travelSchedule.count()).toBe(0);
    });

    test("should apply the trip when it was added in the last hour of its first day", async () => {
      vi.setSystemTime("2026-01-16T00:00:05Z");
      await createHostWithTrip(HOME_TIME_ZONE, { startDate: new Date("2026-01-15T00:00:00Z") });

      expect(await runCron()).toEqual({ timeZonesChanged: 1 });

      await expectHostTimeZone(TRIP_TIME_ZONE);
      expect(await prismock.travelSchedule.count()).toBe(0);
    });

    test("should apply the later trip when two trips start in the same run", async () => {
      await createHostWithTrip(HOME_TIME_ZONE, { startDate: new Date("2026-01-15T11:30:00Z") });
      await prismock.travelSchedule.create({
        data: { id: 2, userId: 1, timeZone: "America/New_York", startDate: new Date("2026-01-15T11:00:00Z") },
      });

      await runCron();

      await expectHostTimeZone(TRIP_TIME_ZONE);
      expect(await prismock.travelSchedule.count()).toBe(0);
    });

    describe("Host with another trip that has an end date", () => {
      const trip = { userId: 1, timeZone: "America/New_York", startDate: new Date("2026-01-15T00:00:00Z") };

      beforeEach(async () => {
        await createHostWithTrip(HOME_TIME_ZONE, { startDate: new Date("2026-01-15T11:30:00Z") });
      });

      test.each([
        ["before", "2026-01-15T11:00:00Z"],
        ["in the same run", "2026-01-15T12:00:00Z"],
      ])("should apply the timezone after the other trip when that one starts %s", async (_, firstRun) => {
        await prismock.travelSchedule.create({
          data: { ...trip, id: 2, endDate: new Date("2026-01-20T00:00:00Z") },
        });

        vi.setSystemTime(firstRun);
        await runCron();
        vi.setSystemTime("2026-01-15T12:00:00Z");
        await runCron();

        await expectHostTimeZone("America/New_York");

        vi.setSystemTime("2026-01-20T05:00:00Z");
        await runCron();

        await expectHostTimeZone(TRIP_TIME_ZONE);
        expect(await prismock.travelSchedule.count()).toBe(0);
      });

      test.each([
        ["ends in the same run", "2026-01-15T06:30:00Z"],
        ["ended more than a day ago", "2026-01-14T00:00:00Z"],
      ])("should apply the timezone when the other trip %s", async (_, endDate) => {
        await prismock.user.update({ where: { id: 1 }, data: { timeZone: trip.timeZone } });
        await prismock.travelSchedule.create({
          data: {
            ...trip,
            id: 2,
            startDate: new Date("2026-01-10T00:00:00Z"),
            endDate: new Date(endDate),
            prevTimeZone: HOME_TIME_ZONE,
          },
        });

        await runCron();

        await expectHostTimeZone(TRIP_TIME_ZONE);
        expect(await prismock.travelSchedule.count()).toBe(0);
      });
    });

    test("should apply every host's trip when one of them has no schedule", async () => {
      const startDate = new Date("2026-01-15T00:00:00Z");
      await prismock.user.create({
        data: { id: 2, email: "host-without-schedule@example.com", timeZone: HOME_TIME_ZONE },
      });
      await prismock.travelSchedule.create({
        data: { id: 2, userId: 2, timeZone: TRIP_TIME_ZONE, startDate },
      });
      await createHostWithTrip(HOME_TIME_ZONE, { startDate });

      expect(await runCron()).toEqual({ timeZonesChanged: 2 });

      expect(await prismock.user.count({ where: { timeZone: TRIP_TIME_ZONE } })).toBe(2);
      expect(await prismock.travelSchedule.count()).toBe(0);
    });
  });

  describe("Trip with an end date", () => {
    test("should apply the trip's timezone and remember the previous one once it has started", async () => {
      await createHostWithTrip(HOME_TIME_ZONE, {
        startDate: new Date("2026-01-15T00:00:00Z"),
        endDate: new Date("2026-01-20T23:59:59Z"),
      });

      expect(await runCron()).toEqual({ timeZonesChanged: 1 });

      await expectHostTimeZone(TRIP_TIME_ZONE);
      expect(await prismock.travelSchedule.findMany({ select: { prevTimeZone: true } })).toEqual([
        { prevTimeZone: HOME_TIME_ZONE },
      ]);
    });

    test.each([
      ["home timezone", "America/New_York", HOME_TIME_ZONE],
      ["timezone picked by hand", "Europe/Berlin", "Europe/Berlin"],
    ])("should remember the %s when the host's other trip ended more than a day ago", async (_, currentTimeZone, prevTimeZone) => {
      await createHostWithTrip(currentTimeZone, {
        startDate: new Date("2026-01-15T00:00:00Z"),
        endDate: new Date("2026-01-20T00:00:00Z"),
      });
      await prismock.travelSchedule.create({
        data: {
          id: 2,
          userId: 1,
          timeZone: "America/New_York",
          startDate: new Date("2026-01-10T00:00:00Z"),
          endDate: new Date("2026-01-14T00:00:00Z"),
          prevTimeZone: HOME_TIME_ZONE,
        },
      });

      await runCron();

      await expectHostTimeZone(TRIP_TIME_ZONE);
      expect(
        await prismock.travelSchedule.findUnique({ where: { id: 1 }, select: { prevTimeZone: true } })
      ).toEqual({ prevTimeZone });
    });

    test("should remember the home timezone for both trips when two trips start in the same run", async () => {
      const startDate = new Date("2026-01-15T00:00:00Z");
      await createHostWithTrip(HOME_TIME_ZONE, { startDate, endDate: new Date("2026-01-20T00:00:00Z") });
      await prismock.travelSchedule.create({
        data: {
          id: 2,
          userId: 1,
          timeZone: "America/New_York",
          startDate,
          endDate: new Date("2026-01-17T00:00:00Z"),
        },
      });

      await runCron();

      expect(await prismock.travelSchedule.findMany({ select: { prevTimeZone: true } })).toEqual([
        { prevTimeZone: HOME_TIME_ZONE },
        { prevTimeZone: HOME_TIME_ZONE },
      ]);
    });

    test("should restore the previous timezone and delete the trip once it is over", async () => {
      await createHostWithTrip(TRIP_TIME_ZONE, {
        startDate: new Date("2026-01-10T00:00:00Z"),
        endDate: new Date("2026-01-14T23:59:59Z"),
        prevTimeZone: HOME_TIME_ZONE,
      });

      expect(await runCron()).toEqual({ timeZonesChanged: 1 });

      await expectHostTimeZone(HOME_TIME_ZONE);
      expect(await prismock.travelSchedule.count()).toBe(0);
    });

    test("should delete the trip without applying it when it was over before the cron ran", async () => {
      await createHostWithTrip(HOME_TIME_ZONE, {
        startDate: new Date("2026-01-14T00:00:00Z"),
        endDate: new Date("2026-01-14T23:59:59Z"),
      });

      expect(await runCron()).toEqual({ timeZonesChanged: 0 });

      await expectHostTimeZone(HOME_TIME_ZONE);
      expect(await prismock.travelSchedule.count()).toBe(0);
    });
  });
});
