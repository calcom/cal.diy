import dayjs from "@calcom/dayjs";
import { getBusyTimesFromLimits } from "@calcom/features/busyTimes/lib/getBusyTimesFromLimits";
import type { EventBusyDetails } from "@calcom/types/Calendar";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EventType, GetUserAvailabilityInitialData } from "./getUserAvailability";
import { UserAvailabilityService } from "./getUserAvailability";

vi.mock("@calcom/features/di/containers/BusyTimes", () => ({
  getBusyTimesService: vi.fn(() => mockBusyTimesService),
}));

vi.mock("@calcom/features/busyTimes/lib/getBusyTimesFromLimits", () => ({
  getBusyTimesFromLimits: vi.fn().mockResolvedValue([]),
  getBusyTimesFromTeamLimits: vi.fn().mockResolvedValue([]),
}));

vi.mock("@calcom/app-store/_utils/getCalendar", () => ({
  getCalendar: vi.fn(),
}));

vi.mock("@calcom/lib/holidays", () => ({
  getHolidayService: vi.fn(() => ({
    getHolidayDatesInRange: vi.fn().mockResolvedValue([]),
  })),
}));

const mockBusyTimesService = {
  getStartEndDateforLimitCheck: vi.fn().mockReturnValue({
    limitDateFrom: dayjs("2025-01-01T00:00:00Z"),
    limitDateTo: dayjs("2025-01-31T23:59:59Z"),
  }),
  getBusyTimesForLimitChecks: vi.fn().mockResolvedValue([]),
  getBusyTimes: vi.fn().mockResolvedValue([]),
};

const mockDependencies: ConstructorParameters<typeof UserAvailabilityService>[0] = {
  oooRepo: {
    findUserOOODays: vi.fn().mockResolvedValue([]),
  },
  bookingRepo: {
    findAcceptedBookingByEventTypeId: vi.fn().mockResolvedValue([]),
  },
  redisClient: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn(),
  },
  eventTypeRepo: {
    findByIdForUserAvailability: vi.fn().mockResolvedValue(null),
    findForSlots: vi.fn().mockResolvedValue(null),
  },
  holidayRepo: {
    findUserSettingsSelect: vi.fn().mockResolvedValue(null),
  },
};

const DATE_FROM = "2025-01-06T00:00:00Z";
const DATE_TO = "2025-01-10T23:59:59Z";

const WHOLE_WINDOW_BLOCKED: EventBusyDetails[] = [
  {
    start: "2025-01-06T00:00:00.000Z",
    end: "2025-01-11T00:00:00.000Z",
    source: "Event Booking Limit for User: 2 per week",
  },
];

const FIRST_DAYS_BLOCKED: EventBusyDetails[] = [
  {
    start: "2025-01-06T00:00:00.000Z",
    end: "2025-01-09T00:00:00.000Z",
    source: "Event Booking Limit for User: 1 per day",
  },
];

const createMockUser = (): NonNullable<GetUserAvailabilityInitialData["user"]> => ({
  id: 1,
  username: "testuser",
  email: "test@example.com",
  bufferTime: 0,
  timeZone: "UTC",
  availability: [
    {
      id: 1,
      userId: 1,
      eventTypeId: null,
      scheduleId: 1,
      days: [1, 2, 3, 4, 5],
      startTime: new Date("1970-01-01T09:00:00Z"),
      endTime: new Date("1970-01-01T17:00:00Z"),
      date: null,
    },
  ],
  timeFormat: 12,
  defaultScheduleId: 1,
  isPlatformManaged: false,
  schedules: [
    {
      id: 1,
      availability: [
        {
          days: [1, 2, 3, 4, 5],
          startTime: new Date("1970-01-01T09:00:00Z"),
          endTime: new Date("1970-01-01T17:00:00Z"),
          date: null,
        },
      ],
      timeZone: "UTC",
    },
  ],
  credentials: [],
  allSelectedCalendars: [],
  userLevelSelectedCalendars: [],
  travelSchedules: [],
});

const createMockEventType = (): NonNullable<EventType> => ({
  id: 100,
  length: 30,
  seatsPerTimeSlot: null,
  timeZone: null,
  schedule: null,
  availability: [],
  hosts: [],
  bookingLimits: { PER_WEEK: 2 },
  durationLimits: null,
  metadata: null,
  useEventLevelSelectedCalendars: false,
  team: null,
  parent: null,
  schedulingType: null,
  assignAllTeamMembers: false,
});

describe("UserAvailabilityService calendar busy times under booking limits", () => {
  let service: UserAvailabilityService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new UserAvailabilityService(mockDependencies);
  });

  const getUsersAvailability = () =>
    service.getUsersAvailability({
      users: [createMockUser()],
      query: {
        dateFrom: DATE_FROM,
        dateTo: DATE_TO,
        eventTypeId: 100,
        returnDateOverrides: false,
      },
      initialData: { eventType: createMockEventType() },
    });

  it("does not query calendars when limits block every date range", async () => {
    vi.mocked(getBusyTimesFromLimits).mockResolvedValueOnce(WHOLE_WINDOW_BLOCKED);

    const [availability] = await getUsersAvailability();

    expect(mockBusyTimesService.getBusyTimes).not.toHaveBeenCalled();
    expect(availability.dateRanges).toEqual([]);
    expect(availability.oooExcludedDateRanges).toEqual([]);
    expect(availability.busy).toEqual([
      { start: "2025-01-06T00:00:00.000Z", end: "2025-01-11T00:00:00.000Z" },
    ]);
  });

  it("still queries calendars when limits leave part of the window open", async () => {
    vi.mocked(getBusyTimesFromLimits).mockResolvedValueOnce(FIRST_DAYS_BLOCKED);

    const [availability] = await getUsersAvailability();

    expect(mockBusyTimesService.getBusyTimes).toHaveBeenCalledTimes(1);
    expect(mockBusyTimesService.getBusyTimes).toHaveBeenCalledWith(
      expect.objectContaining({
        startTime: dayjs(DATE_FROM).toISOString(),
        endTime: dayjs(DATE_TO).toISOString(),
      })
    );
    expect(availability.dateRanges.map(({ start }) => start.toISOString())).toEqual([
      "2025-01-09T09:00:00.000Z",
      "2025-01-10T09:00:00.000Z",
    ]);
  });

  it("still queries calendars when there are no limit busy times", async () => {
    await getUsersAvailability();

    expect(mockBusyTimesService.getBusyTimes).toHaveBeenCalledTimes(1);
  });

  it("still queries calendars for the troubleshooter, which shows every calendar event", async () => {
    vi.mocked(getBusyTimesFromLimits).mockResolvedValueOnce(WHOLE_WINDOW_BLOCKED);

    await service.getUserAvailabilityIncludingBusyTimesFromLimits(
      {
        dateFrom: dayjs(DATE_FROM),
        dateTo: dayjs(DATE_TO),
        eventTypeId: 100,
        returnDateOverrides: false,
      },
      { user: createMockUser(), eventType: createMockEventType() }
    );

    expect(mockBusyTimesService.getBusyTimes).toHaveBeenCalledTimes(1);
  });
});
