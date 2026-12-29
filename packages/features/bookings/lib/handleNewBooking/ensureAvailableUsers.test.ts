import dayjs from "@calcom/dayjs";
import { getUserAvailabilityService } from "@calcom/features/di/containers/GetUserAvailability";
import { ErrorCode } from "@calcom/lib/errorCodes";
import logger from "@calcom/lib/logger";
import prisma from "@calcom/prisma";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ensureAvailableUsers } from "./ensureAvailableUsers";

vi.mock("@calcom/features/di/containers/GetUserAvailability", () => ({
  getUserAvailabilityService: vi.fn(),
}));

vi.mock("@calcom/features/di/containers/BusyTimes", () => ({
  getBusyTimesService: () => ({
    getBusyTimesForLimitChecks: vi.fn().mockResolvedValue([]),
  }),
}));

describe("ensureAvailableUsers - restriction schedule with per-host duration (Finding D)", () => {
  const dateString = dayjs.utc().add(2, "day").format("YYYY-MM-DD");

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(prisma.schedule, "findUnique").mockResolvedValue({
      id: 99,
      timeZone: "UTC",
      userId: 101,
      availability: [
        {
          days: [0, 1, 2, 3, 4, 5, 6],
          startTime: new Date("1970-01-01T09:00:00.000Z"),
          endTime: new Date("1970-01-01T09:30:00.000Z"),
          date: null,
        },
      ],
      user: {
        id: 101,
        defaultScheduleId: null,
        travelSchedules: [],
      },
    } as never);
  });

  it("rejects 60m host when restriction schedule only allows 09:00-09:30", async () => {
    vi.mocked(getUserAvailabilityService).mockReturnValue({
      getUsersAvailability: vi.fn().mockResolvedValue([
        {
          timeZone: "UTC",
          dateRanges: [
            {
              start: dayjs.utc(`${dateString}T09:00:00.000Z`),
              end: dayjs.utc(`${dateString}T11:00:00.000Z`),
            },
          ],
          oooExcludedDateRanges: [
            {
              start: dayjs.utc(`${dateString}T09:00:00.000Z`),
              end: dayjs.utc(`${dateString}T11:00:00.000Z`),
            },
          ],
          busy: [],
        },
      ]),
    } as never);

    await expect(
      ensureAvailableUsers(
        {
          id: 1,
          length: 30,
          beforeEventBuffer: 0,
          afterEventBuffer: 0,
          restrictionScheduleId: 99,
          useBookerTimezone: false,
          bookingLimits: null,
          durationLimits: null,
          recurringEvent: null,
          users: [{ id: 101, duration: 60 }],
        } as never,
        {
          dateFrom: `${dateString}T09:00:00.000Z`,
          dateTo: `${dateString}T09:30:00.000Z`,
          timeZone: "UTC",
          perHostDefaultDuration: 30,
        },
        logger.getSubLogger({ prefix: ["test"] })
      )
    ).rejects.toThrow(ErrorCode.BookingNotAllowedByRestrictionSchedule);
  });

  it("keeps 30m host when restriction schedule allows 09:00-09:30 and another candidate is 60m", async () => {
    vi.mocked(getUserAvailabilityService).mockReturnValue({
      getUsersAvailability: vi.fn().mockResolvedValue([
        {
          timeZone: "UTC",
          dateRanges: [
            {
              start: dayjs.utc(`${dateString}T09:00:00.000Z`),
              end: dayjs.utc(`${dateString}T11:00:00.000Z`),
            },
          ],
          oooExcludedDateRanges: [
            {
              start: dayjs.utc(`${dateString}T09:00:00.000Z`),
              end: dayjs.utc(`${dateString}T11:00:00.000Z`),
            },
          ],
          busy: [],
        },
        {
          timeZone: "UTC",
          dateRanges: [
            {
              start: dayjs.utc(`${dateString}T09:00:00.000Z`),
              end: dayjs.utc(`${dateString}T11:00:00.000Z`),
            },
          ],
          oooExcludedDateRanges: [
            {
              start: dayjs.utc(`${dateString}T09:00:00.000Z`),
              end: dayjs.utc(`${dateString}T11:00:00.000Z`),
            },
          ],
          busy: [],
        },
      ]),
    } as never);

    const available = await ensureAvailableUsers(
      {
        id: 1,
        length: 30,
        beforeEventBuffer: 0,
        afterEventBuffer: 0,
        restrictionScheduleId: 99,
        useBookerTimezone: false,
        bookingLimits: null,
        durationLimits: null,
        recurringEvent: null,
        users: [
          { id: 101, duration: 60 },
          { id: 102, duration: 30 },
        ],
      } as never,
      {
        dateFrom: `${dateString}T09:00:00.000Z`,
        dateTo: `${dateString}T09:30:00.000Z`,
        timeZone: "UTC",
        perHostDefaultDuration: 30,
      },
      logger.getSubLogger({ prefix: ["test"] })
    );

    expect(available.map((u) => u.id)).toEqual([102]);
  });
});
