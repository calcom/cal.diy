import type { PrismaClient } from "@calcom/prisma";
import { beforeEach, describe, expect, it } from "vitest";
import type { TUpdateInputSchema } from "./ScheduleService";
import { ScheduleService } from "./ScheduleService";

type AvailabilityRow = {
  id: number;
  scheduleId: number;
  days: number[];
  startTime: Date;
  endTime: Date;
  date: Date | null;
};

type DateFilter = { date: null } | { date: { not: null } } | { scheduleId: { equals: number } };

type UpdateArgs = {
  where: { id: number };
  data: {
    timeZone?: string;
    name?: string;
    availability?: {
      deleteMany: DateFilter | DateFilter[];
      createMany: {
        data: { days?: number[]; startTime: Date; endTime: Date; date?: Date | null }[];
      };
    };
  };
};

const SCHEDULE_ID = 1;
const USER = { id: 10, defaultScheduleId: SCHEDULE_ID, timeZone: "UTC" };

const time = (hours: number) => new Date(Date.UTC(1970, 0, 1, hours, 0));
const workingDay = () => [{ start: time(9), end: time(17) }];

/**
 * In-memory stand-in for the Prisma schedule/availability writes used by ScheduleService.
 * It applies deleteMany filters and createMany rows the same way Prisma does, so tests
 * can replay two tabs saving against one schedule.
 */
function createFakePrisma() {
  let nextId = 1;
  let rows: AvailabilityRow[] = [];

  const matches = (row: AvailabilityRow, filter: DateFilter) => {
    if (!("date" in filter)) return row.scheduleId === SCHEDULE_ID;
    if (filter.date === null) return row.date === null;
    return row.date !== null;
  };

  const fake = {
    schedule: {
      findUnique: async () => ({ id: SCHEDULE_ID, userId: USER.id, name: "Working hours" }),
      update: async ({ data }: UpdateArgs) => {
        if (data.availability) {
          const { deleteMany, createMany } = data.availability;
          const filters = Array.isArray(deleteMany) ? deleteMany : [deleteMany];
          rows = rows.filter((row) => !filters.some((filter) => matches(row, filter)));
          rows.push(
            ...createMany.data.map((row) => ({
              id: nextId++,
              scheduleId: SCHEDULE_ID,
              days: row.days ?? [],
              startTime: row.startTime,
              endTime: row.endTime,
              date: row.date ?? null,
            }))
          );
        }
        return {
          id: SCHEDULE_ID,
          userId: USER.id,
          name: data.name ?? "Working hours",
          timeZone: data.timeZone ?? null,
          availability: rows.map((row) => ({ ...row })),
          eventType: [],
        };
      },
    },
  };

  return {
    prisma: fake as unknown as PrismaClient,
    rows: () => rows,
  };
}

const weeklyOverrideRows = (rows: AvailabilityRow[]) => rows.filter((row) => row.date === null);
const overrideRows = (rows: AvailabilityRow[]) => rows.filter((row) => row.date !== null);

describe("ScheduleService.update", () => {
  let fake: ReturnType<typeof createFakePrisma>;
  let service: ScheduleService;

  const save = (input: Omit<TUpdateInputSchema, "scheduleId">) =>
    service.update({ input: { scheduleId: SCHEDULE_ID, ...input }, user: USER });

  beforeEach(() => {
    fake = createFakePrisma();
    service = new ScheduleService(fake.prisma);
  });

  it("keeps a date override saved in another tab when a stale tab saves weekly hours", async () => {
    const monToFri = [[], workingDay(), workingDay(), workingDay(), workingDay(), workingDay(), []];
    await save({ name: "Working hours", schedule: monToFri });

    const overrideFromTabA = {
      start: new Date(Date.UTC(2027, 0, 5, 12)),
      end: new Date(Date.UTC(2027, 0, 5, 14)),
    };
    await save({ name: "Working hours", schedule: monToFri, dateOverrides: [overrideFromTabA] });

    const monToSat = monToFri.map((day, weekday) => (weekday === 6 ? workingDay() : day));
    const result = await save({ name: "Working hours", schedule: monToSat });

    expect(overrideRows(fake.rows())).toHaveLength(1);
    expect(overrideRows(fake.rows())[0].startTime).toEqual(overrideFromTabA.start);
    const saturday = result.availability?.[6] ?? [];
    expect(saturday.map((slot) => [slot.start.getUTCHours(), slot.end.getUTCHours()])).toEqual([[9, 17]]);
  });

  it("replaces only date overrides when only dateOverrides is sent", async () => {
    await save({
      name: "Working hours",
      schedule: [[], workingDay(), workingDay(), workingDay(), workingDay(), workingDay(), []],
    });
    const weeklyBefore = weeklyOverrideRows(fake.rows());

    const newOverride = { start: new Date(Date.UTC(2027, 1, 1, 8)), end: new Date(Date.UTC(2027, 1, 1, 9)) };
    await save({ name: "Working hours", dateOverrides: [newOverride] });

    expect(weeklyOverrideRows(fake.rows())).toEqual(weeklyBefore);
    expect(overrideRows(fake.rows())).toHaveLength(1);
  });

  it("clears date overrides when an empty dateOverrides list is sent", async () => {
    await save({
      name: "Working hours",
      schedule: [[], workingDay(), [], [], [], [], []],
      dateOverrides: [{ start: new Date(Date.UTC(2027, 0, 5, 12)), end: new Date(Date.UTC(2027, 0, 5, 13)) }],
    });

    await save({
      name: "Working hours",
      schedule: [[], workingDay(), [], [], [], [], []],
      dateOverrides: [],
    });

    expect(overrideRows(fake.rows())).toHaveLength(0);
    expect(weeklyOverrideRows(fake.rows())).toHaveLength(1);
  });

  it("does not touch availability on a rename-only update", async () => {
    await save({
      name: "Working hours",
      schedule: [[], workingDay(), [], [], [], [], []],
      dateOverrides: [{ start: new Date(Date.UTC(2027, 0, 5, 12)), end: new Date(Date.UTC(2027, 0, 5, 13)) }],
    });
    const rowsBefore = fake.rows();

    await save({ name: "Renamed" });

    expect(fake.rows()).toEqual(rowsBefore);
  });

  it("inserts each date override once when weekly hours are not sent", async () => {
    const overrides = [
      { start: new Date(Date.UTC(2027, 0, 5, 12)), end: new Date(Date.UTC(2027, 0, 5, 13)) },
      { start: new Date(Date.UTC(2027, 0, 6, 12)), end: new Date(Date.UTC(2027, 0, 6, 13)) },
    ];

    await save({ name: "Working hours", dateOverrides: overrides });

    expect(overrideRows(fake.rows())).toHaveLength(2);
  });

  it("lets an explicitly sent dateOverrides list replace overrides, even a stale one", async () => {
    const overrideFromTabA = {
      start: new Date(Date.UTC(2027, 0, 5, 12)),
      end: new Date(Date.UTC(2027, 0, 5, 14)),
    };
    await save({ name: "Working hours", dateOverrides: [overrideFromTabA] });

    await save({ name: "Working hours", dateOverrides: [] });

    expect(overrideRows(fake.rows())).toHaveLength(0);
  });
});
