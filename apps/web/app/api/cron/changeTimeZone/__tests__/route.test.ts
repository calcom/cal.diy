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

    test("should wait until the host's trip with an end date is over", async () => {
      await createHostWithTrip("America/New_York", {
        startDate: new Date("2026-01-10T00:00:00Z"),
        endDate: new Date("2026-01-15T00:00:00Z"),
        timeZone: "America/New_York",
        prevTimeZone: HOME_TIME_ZONE,
      });
      const startDate = new Date("2026-01-14T20:30:00-05:00");
      await prismock.travelSchedule.create({
        data: { id: 2, userId: 1, timeZone: TRIP_TIME_ZONE, startDate },
      });

      for (const hour of ["02", "03", "04"]) {
        vi.setSystemTime(`2026-01-15T${hour}:00:00Z`);
        expect(await runCron()).toEqual({ timeZonesChanged: 0 });
      }

      await expectHostTimeZone("America/New_York");
      expect(await prismock.travelSchedule.count()).toBe(2);

      for (const hour of ["05", "06"]) {
        vi.setSystemTime(`2026-01-15T${hour}:00:00Z`);
        await runCron();
      }

      await expectHostTimeZone(TRIP_TIME_ZONE);
      expect(await prismock.travelSchedule.count()).toBe(0);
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
