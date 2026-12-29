import dayjs from "@calcom/dayjs";
import { createContainer } from "@calcom/features/di/di";
import { qualifiedHostsModule } from "@calcom/features/di/modules/QualifiedHosts";
import { DI_TOKENS } from "@calcom/features/di/tokens";
import { BookingDateInPastError, isTimeOutOfBounds } from "@calcom/lib/isOutOfBounds";
import { PeriodType, SchedulingType } from "@calcom/prisma/enums";
import { TRPCError } from "@trpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IAvailableSlotsService } from "./util";
import { AvailableSlotsService } from "./util";

vi.mock("@calcom/features/watchlist/operations/filter-blocked-hosts.controller", () => ({
  filterBlockedHosts: vi.fn(async (hosts: unknown[]) => ({
    eligibleHosts: hosts,
    blockedCount: 0,
  })),
}));

describe("BookingDateInPastError handling", () => {
  it("should convert BookingDateInPastError to TRPCError with BAD_REQUEST code", () => {
    const testFilteringLogic = () => {
      const mockSlot = {
        time: "2024-05-20T12:30:00.000Z", // Past date
        attendees: 1,
      };

      const mockEventType = {
        minimumBookingNotice: 0,
      };

      const isFutureLimitViolationForTheSlot = false; // Mock this to false

      let isOutOfBounds = false;
      try {
        // This will throw BookingDateInPastError for past dates
        isOutOfBounds = isTimeOutOfBounds({
          time: mockSlot.time,
          minimumBookingNotice: mockEventType.minimumBookingNotice,
        });
      } catch (error) {
        if (error instanceof BookingDateInPastError) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: error.message,
          });
        }
        throw error;
      }

      return !isFutureLimitViolationForTheSlot && !isOutOfBounds;
    };

    // This should throw a TRPCError with BAD_REQUEST code
    expect(() => testFilteringLogic()).toThrow(TRPCError);
    expect(() => testFilteringLogic()).toThrow("Attempting to book a meeting in the past.");
  });
});

describe("AvailableSlotsService - per-host duration", () => {
  const targetDate = dayjs.utc().add(7, "day").format("YYYY-MM-DD");
  const startTime = `${targetDate}T00:00:00.000Z`;
  const endTime = `${targetDate}T23:59:59.000Z`;

  const makeHost = ({
    id,
    duration,
    isFixed = false,
    groupId = null,
  }: {
    id: number;
    duration: number | null;
    isFixed?: boolean;
    groupId?: string | null;
  }) => ({
    isFixed,
    groupId,
    duration,
    user: {
      id,
      email: `host-${id}@example.com`,
      timeZone: "UTC",
      credentials: [],
    },
  });

  const createService = ({
    schedulingType,
    eventLength,
    slotInterval,
    hosts,
    availabilities,
    reservedSlots = [],
    useRealQualifiedHostsModule = false,
  }: {
    schedulingType: SchedulingType;
    eventLength: number;
    slotInterval?: number | null;
    hosts: ReturnType<typeof makeHost>[];
    availabilities: { start: string; end: string }[][];
    reservedSlots?: {
      uid: string;
      isSeat: boolean;
      eventTypeId: number;
      slotUtcStartDate: Date;
      slotUtcEndDate: Date;
    }[];
    useRealQualifiedHostsModule?: boolean;
  }) => {
    const fixedHosts = hosts.filter((h) => h.isFixed);
    const qualifiedRRHosts = hosts.filter((h) => !h.isFixed);
    const container = createContainer();
    container.load(DI_TOKENS.QUALIFIED_HOSTS_SERVICE_MODULE, qualifiedHostsModule);
    const realQualifiedHostsService = container.get(DI_TOKENS.QUALIFIED_HOSTS_SERVICE);

    const deps = {
      eventTypeRepo: {
        findForSlots: vi.fn().mockResolvedValue({
          id: 1,
          slug: "team-event",
          length: eventLength,
          slotInterval: slotInterval ?? null,
          offsetStart: 0,
          minimumBookingNotice: 0,
          beforeEventBuffer: 0,
          afterEventBuffer: 0,
          schedulingType,
          periodType: PeriodType.UNLIMITED,
          periodDays: null,
          periodCountCalendarDays: false,
          periodStartDate: null,
          periodEndDate: null,
          bookingLimits: null,
          durationLimits: null,
          seatsPerTimeSlot: null,
          onlyShowFirstAvailableSlot: false,
          showOptimizedSlots: false,
          restrictionScheduleId: null,
          useBookerTimezone: false,
          timeZone: "UTC",
          schedule: { timeZone: "UTC" },
          team: { id: 10, parentId: null },
          parent: null,
          userId: null,
          hosts,
          users: [],
        }),
      },
      qualifiedHostsService: useRealQualifiedHostsModule
        ? realQualifiedHostsService
        : {
            findQualifiedHostsWithDelegationCredentials: vi.fn().mockResolvedValue({
              qualifiedRRHosts,
              allFallbackRRHosts: [],
              fixedHosts,
            }),
          },
      bookingRepo: {
        findAllExistingBookingsForEventTypeBetween: vi.fn().mockResolvedValue([]),
      },
      oooRepo: {
        findManyOOO: vi.fn().mockResolvedValue([]),
      },
      selectedSlotRepo: {
        findManyUnexpiredSlots: vi.fn().mockResolvedValue(reservedSlots),
        deleteManyExpiredSlots: vi.fn().mockResolvedValue(undefined),
      },
      userAvailabilityService: {
        getUsersAvailability: vi.fn().mockResolvedValue(
          availabilities.map((ranges) => ({
            timeZone: "UTC",
            dateRanges: ranges.map((r) => ({ start: dayjs.utc(r.start), end: dayjs.utc(r.end) })),
            oooExcludedDateRanges: ranges.map((r) => ({
              start: dayjs.utc(r.start),
              end: dayjs.utc(r.end),
            })),
            busy: [],
            currentSeats: undefined,
            datesOutOfOffice: undefined,
          }))
        ),
      },
      noSlotsNotificationService: {
        handleNotificationWhenNoSlots: vi.fn().mockResolvedValue(undefined),
      },
      scheduleRepo: {
        findScheduleByIdForBuildDateRanges: vi.fn(),
      },
      busyTimesService: {
        getBusyTimesForLimitChecks: vi.fn().mockResolvedValue([]),
      },
      userRepo: {},
      redisClient: {
        get: vi.fn().mockResolvedValue(null),
        set: vi.fn().mockResolvedValue(undefined),
      },
    };

    return new AvailableSlotsService(deps as unknown as IAvailableSlotsService);
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps unchanged 30m round-robin slots when all hosts have null duration", async () => {
    const service = createService({
      schedulingType: SchedulingType.ROUND_ROBIN,
      eventLength: 30,
      slotInterval: 30,
      hosts: [makeHost({ id: 1, duration: null }), makeHost({ id: 2, duration: null })],
      availabilities: [
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }],
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }],
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([
      `${targetDate}T09:00:00.000Z`,
      `${targetDate}T09:30:00.000Z`,
    ]);
  });

  it("computes round-robin slots per host duration and unions start times", async () => {
    // Host 1 (30m) is only free 09:00-09:30; Host 2 (60m) is free 09:00-11:00.
    // 09:00 fits Host 1 (30m) and Host 2 (60m); 09:30 fits Host 2 (60m) only;
    // 10:00 fits Host 2 (60m) only; 10:30 fits neither.
    const service = createService({
      schedulingType: SchedulingType.ROUND_ROBIN,
      eventLength: 30,
      slotInterval: 30,
      hosts: [makeHost({ id: 1, duration: 30 }), makeHost({ id: 2, duration: 60 })],
      availabilities: [
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T09:30:00.000Z` }],
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T11:00:00.000Z` }],
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([
      `${targetDate}T09:00:00.000Z`,
      `${targetDate}T09:30:00.000Z`,
      `${targetDate}T10:00:00.000Z`,
    ]);
  });

  it("keeps shorter round-robin host slot when longer host cannot fit at end of window", async () => {
    const service = createService({
      schedulingType: SchedulingType.ROUND_ROBIN,
      eventLength: 30,
      slotInterval: 30,
      hosts: [makeHost({ id: 1, duration: 30 }), makeHost({ id: 2, duration: 60 })],
      availabilities: [
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }],
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }],
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([
      `${targetDate}T09:00:00.000Z`,
      `${targetDate}T09:30:00.000Z`,
    ]);
  });

  it("uses max host duration for collective events when any host has an override", async () => {
    // Both hosts are free 09:00-10:00; Host 1 = 30m, Host 2 = 60m -> effective collective length = 60m.
    // Only 09:00 fits a 60m meeting.
    const service = createService({
      schedulingType: SchedulingType.COLLECTIVE,
      eventLength: 30,
      slotInterval: 30,
      hosts: [
        makeHost({ id: 1, duration: 30, isFixed: true }),
        makeHost({ id: 2, duration: 60, isFixed: true }),
      ],
      availabilities: [
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }],
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }],
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([`${targetDate}T09:00:00.000Z`]);
  });

  it("keeps unchanged 30m collective slots when all hosts have null duration", async () => {
    const service = createService({
      schedulingType: SchedulingType.COLLECTIVE,
      eventLength: 30,
      slotInterval: 30,
      hosts: [
        makeHost({ id: 1, duration: null, isFixed: true }),
        makeHost({ id: 2, duration: null, isFixed: true }),
      ],
      availabilities: [
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }],
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }],
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([
      `${targetDate}T09:00:00.000Z`,
      `${targetDate}T09:30:00.000Z`,
    ]);
  });

  it("retains round-robin slot if shorter-duration candidate is free of reserved slot conflict", async () => {
    // 09:30-10:00 is reserved. At 09:00, Host 2 (60m) conflicts, while Host 1 (30m) fits cleanly.
    const service = createService({
      schedulingType: SchedulingType.ROUND_ROBIN,
      eventLength: 30,
      slotInterval: 30,
      hosts: [makeHost({ id: 1, duration: 30 }), makeHost({ id: 2, duration: 60 })],
      availabilities: [
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T11:00:00.000Z` }],
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T11:00:00.000Z` }],
      ],
      reservedSlots: [
        {
          uid: "other-booker-uid",
          isSeat: false,
          eventTypeId: 1,
          slotUtcStartDate: new Date(`${targetDate}T09:30:00.000Z`),
          slotUtcEndDate: new Date(`${targetDate}T10:00:00.000Z`),
        },
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([
      `${targetDate}T09:00:00.000Z`,
      `${targetDate}T10:00:00.000Z`,
      `${targetDate}T10:30:00.000Z`,
    ]);
  });

  it("Finding A: preserves host duration through the real QualifiedHosts DI module", async () => {
    const service = createService({
      schedulingType: SchedulingType.ROUND_ROBIN,
      eventLength: 30,
      slotInterval: 30,
      hosts: [makeHost({ id: 1, duration: 60 })],
      availabilities: [[{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }]],
      useRealQualifiedHostsModule: true,
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([`${targetDate}T09:00:00.000Z`]);
  });

  it("Finding E: excludes two-group round-robin slot when one group cannot cover the resolved max duration", async () => {
    // Group 1 host is 60m (free 09:00-10:00); Group 2 host is 30m (free 09:00-09:30 only).
    // Resolved meeting length = max(60, 30) = 60m, so 09:00 is not covered by Group 2.
    const service = createService({
      schedulingType: SchedulingType.ROUND_ROBIN,
      eventLength: 30,
      slotInterval: 30,
      hosts: [
        makeHost({ id: 1, duration: 60, groupId: "group-1" }),
        makeHost({ id: 2, duration: 30, groupId: "group-2" }),
      ],
      availabilities: [
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:00:00.000Z` }],
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T09:30:00.000Z` }],
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time) ?? []).toEqual([]);
  });

  it("Finding E: excludes two-group round-robin slot when a reserved slot conflicts with the resolved max duration", async () => {
    // Group 1 host is 60m, Group 2 host is 30m; both free 09:00-11:00.
    // Non-seat reserved slot 09:30-10:00 conflicts with the resolved 60m interval starting at 09:00.
    const service = createService({
      schedulingType: SchedulingType.ROUND_ROBIN,
      eventLength: 30,
      slotInterval: 30,
      hosts: [
        makeHost({ id: 1, duration: 60, groupId: "group-1" }),
        makeHost({ id: 2, duration: 30, groupId: "group-2" }),
      ],
      availabilities: [
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T11:00:00.000Z` }],
        [{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T11:00:00.000Z` }],
      ],
      reservedSlots: [
        {
          uid: "other-booker-uid",
          isSeat: false,
          eventTypeId: 1,
          slotUtcStartDate: new Date(`${targetDate}T09:30:00.000Z`),
          slotUtcEndDate: new Date(`${targetDate}T10:00:00.000Z`),
        },
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([`${targetDate}T10:00:00.000Z`]);
  });

  it("Finding F: checks reserved slots against fixed-only fallback length when no round-robin hosts exist", async () => {
    // Round-robin event with default 30m and a fixed host overridden to 60m, no RR hosts.
    // Reserved slot 09:30-10:00 must block 09:00 (09:00-10:00 conflicts), leaving 10:00.
    const service = createService({
      schedulingType: SchedulingType.ROUND_ROBIN,
      eventLength: 30,
      slotInterval: 30,
      hosts: [makeHost({ id: 1, duration: 60, isFixed: true })],
      availabilities: [[{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T11:00:00.000Z` }]],
      reservedSlots: [
        {
          uid: "other-booker-uid",
          isSeat: false,
          eventTypeId: 1,
          slotUtcStartDate: new Date(`${targetDate}T09:30:00.000Z`),
          slotUtcEndDate: new Date(`${targetDate}T10:00:00.000Z`),
        },
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([`${targetDate}T10:00:00.000Z`]);
  });

  it("Step 5: keeps unchanged default slots and reserved-slot check for fixed-only event with null duration", async () => {
    const service = createService({
      schedulingType: SchedulingType.ROUND_ROBIN,
      eventLength: 30,
      slotInterval: 30,
      hosts: [makeHost({ id: 1, duration: null, isFixed: true })],
      availabilities: [[{ start: `${targetDate}T09:00:00.000Z`, end: `${targetDate}T10:30:00.000Z` }]],
      reservedSlots: [
        {
          uid: "other-booker-uid",
          isSeat: false,
          eventTypeId: 1,
          slotUtcStartDate: new Date(`${targetDate}T09:30:00.000Z`),
          slotUtcEndDate: new Date(`${targetDate}T10:00:00.000Z`),
        },
      ],
    });

    const result = await service._getAvailableSlots({
      input: { eventTypeId: 1, startTime, endTime, timeZone: "UTC" },
    });

    expect(result.slots[targetDate]?.map((s) => s.time)).toEqual([
      `${targetDate}T09:00:00.000Z`,
      `${targetDate}T10:00:00.000Z`,
    ]);
  });
});
