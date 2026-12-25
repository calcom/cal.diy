import { sendScheduledEmailsAndSMS } from "@calcom/emails/email-manager";
import getWebhooks from "@calcom/features/webhooks/lib/getWebhooks";
import sendPayload from "@calcom/features/webhooks/lib/sendOrSchedulePayload";
import type { PrismaClient } from "@calcom/prisma";
import { BookingStatus } from "@calcom/prisma/enums";
import type { CalendarEvent } from "@calcom/types/Calendar";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { handleConfirmation } from "./handleConfirmation";
import { scheduleNoShowTriggers } from "./handleNewBooking/scheduleNoShowTriggers";

const REFERENCES = [{ type: "google_calendar", uid: "calendar-event-1" }];

const eventManagerMocks = vi.hoisted(() => ({
  create: vi.fn(),
  deleteEventsAndMeetings: vi.fn(),
}));

vi.mock("@calcom/features/bookings/lib/EventManager", () => ({
  default: class {
    create = eventManagerMocks.create;
    deleteEventsAndMeetings = eventManagerMocks.deleteEventsAndMeetings;
  },
}));
vi.mock("@calcom/emails/email-manager", () => ({ sendScheduledEmailsAndSMS: vi.fn() }));
vi.mock("@calcom/features/webhooks/lib/getWebhooks", () => ({ default: vi.fn().mockResolvedValue([]) }));
vi.mock("@calcom/features/webhooks/lib/scheduleTrigger", () => ({ scheduleTrigger: vi.fn() }));
vi.mock("@calcom/features/webhooks/lib/sendOrSchedulePayload", () => ({
  default: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("./handleNewBooking/scheduleNoShowTriggers", () => ({ scheduleNoShowTriggers: vi.fn() }));

type Row = { id: number; uid: string; status: BookingStatus; recurringEventId: string | null };
type FakeDb = { rows: Row[]; get: (id: number) => Row | undefined };

/** Occurrence N of a series starts N-1 weeks after the first one. */
const occurrenceStart = (id: number) => new Date(Date.UTC(2027, 0, 4 + (id - 1) * 7, 10));

/** In-memory bookings whose `update` honours every field in `where`, like Prisma does. */
function createFakePrisma(rows: Row[]) {
  const copies = rows.map((row) => ({ ...row }));
  const db: FakeDb = { rows: copies, get: (id) => copies.find((row) => row.id === id) };
  const prisma = {
    booking: {
      findMany: vi.fn(async ({ where }: { where: { recurringEventId: string; status: BookingStatus } }) =>
        db.rows.filter(
          (row) => row.recurringEventId === where.recurringEventId && row.status === where.status
        )
      ),
      count: vi.fn(
        async ({ where }: { where: { recurringEventId: string; startTime: { gte: Date; lte: Date } } }) =>
          db.rows.filter(
            (row) =>
              row.recurringEventId === where.recurringEventId &&
              occurrenceStart(row.id) >= where.startTime.gte &&
              occurrenceStart(row.id) <= where.startTime.lte
          ).length
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: number; status?: BookingStatus };
          data: { status: BookingStatus };
        }) => {
          const row = db.get(where.id);
          if (!row || (where.status && row.status !== where.status)) {
            throw Object.assign(new Error("No record was found for an update."), { code: "P2025" });
          }
          row.status = data.status;
          return {
            ...row,
            startTime: occurrenceStart(row.id),
            endTime: new Date(occurrenceStart(row.id).getTime() + 30 * 60 * 1000),
            location: null,
            eventType: null,
            attendees: [],
            metadata: {},
            responses: { name: "Attendee", email: "attendee@example.com" },
            customInputs: null,
          };
        }
      ),
    },
  };
  return { db, prisma: prisma as unknown as PrismaClient };
}

/** The attendee's cancellation lands while the host's confirmation is creating calendar events. */
function cancelDuringEventCreation(db: FakeDb, ids: number[]) {
  eventManagerMocks.create.mockImplementationOnce(async () => {
    for (const id of ids) db.get(id)!.status = BookingStatus.CANCELLED;
    return { results: [{ success: true, type: "google_calendar" }], referencesToCreate: REFERENCES };
  });
}

const evt = {
  type: "intro",
  title: "Intro call",
  startTime: "2027-01-04T10:00:00.000Z",
  endTime: "2027-01-04T10:30:00.000Z",
  organizer: { email: "host@example.com", name: "Host", timeZone: "UTC", language: { locale: "en" } },
  attendees: [],
} as unknown as CalendarEvent;

function confirm(
  prisma: PrismaClient,
  options: {
    status: BookingStatus;
    recurringEventId?: string;
    requiredStatus?: BookingStatus;
    evt?: CalendarEvent;
  }
) {
  return handleConfirmation({
    user: {
      id: 101,
      username: "host",
      email: "host@example.com",
      credentials: [],
      destinationCalendar: null,
    } as never,
    evt: options.evt ?? evt,
    prisma,
    bookingId: 1,
    recurringEventId: options.recurringEventId,
    requiredStatus: options.requiredStatus,
    booking: {
      id: 1,
      uid: "booking-1",
      startTime: new Date("2027-01-04T10:00:00.000Z"),
      eventType: null,
      metadata: {},
      eventTypeId: null,
      smsReminderNumber: null,
      userId: 101,
      location: null,
      status: options.status,
    },
    traceContext: { traceId: "test", spanId: "test", operation: "test" },
  });
}

function expectNothingAnnounced() {
  expect(sendScheduledEmailsAndSMS).not.toHaveBeenCalled();
  expect(getWebhooks).not.toHaveBeenCalled();
  expect(scheduleNoShowTriggers).not.toHaveBeenCalled();
}

describe("handleConfirmation when the booking changes while it is being confirmed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getWebhooks).mockResolvedValue([]);
    eventManagerMocks.create.mockResolvedValue({
      results: [{ success: true, type: "google_calendar" }],
      referencesToCreate: REFERENCES,
    });
  });

  it("keeps an attendee's cancellation, removes the new calendar event and announces nothing", async () => {
    const { db, prisma } = createFakePrisma([
      { id: 1, uid: "booking-1", status: BookingStatus.PENDING, recurringEventId: null },
    ]);
    cancelDuringEventCreation(db, [1]);

    await expect(
      confirm(prisma, { status: BookingStatus.PENDING, requiredStatus: BookingStatus.PENDING })
    ).rejects.toThrow("Booking is no longer awaiting confirmation");

    expect(db.get(1)?.status).toBe(BookingStatus.CANCELLED);
    expect(eventManagerMocks.deleteEventsAndMeetings).toHaveBeenCalledWith(
      expect.objectContaining({ bookingReferences: REFERENCES, isBookingInRecurringSeries: false })
    );
    expectNothingAnnounced();
  });

  it("confirms normally when nothing changed in the meantime", async () => {
    const { db, prisma } = createFakePrisma([
      { id: 1, uid: "booking-1", status: BookingStatus.PENDING, recurringEventId: null },
    ]);

    await confirm(prisma, { status: BookingStatus.PENDING, requiredStatus: BookingStatus.PENDING });

    expect(db.get(1)?.status).toBe(BookingStatus.ACCEPTED);
    expect(sendScheduledEmailsAndSMS).toHaveBeenCalledTimes(1);
    expect(scheduleNoShowTriggers).toHaveBeenCalledTimes(1);
    expect(eventManagerMocks.deleteEventsAndMeetings).not.toHaveBeenCalled();
  });

  it("still confirms a paid booking that payment already marked ACCEPTED (no required status)", async () => {
    const { db, prisma } = createFakePrisma([
      { id: 1, uid: "booking-1", status: BookingStatus.ACCEPTED, recurringEventId: null },
    ]);

    await confirm(prisma, { status: BookingStatus.PENDING });

    expect(db.get(1)?.status).toBe(BookingStatus.ACCEPTED);
    expect(sendScheduledEmailsAndSMS).toHaveBeenCalledTimes(1);
  });

  it("accepts the rest of a recurring series but leaves an occurrence cancelled in the meantime", async () => {
    const { db, prisma } = createFakePrisma([
      { id: 1, uid: "booking-1", status: BookingStatus.PENDING, recurringEventId: "series" },
      { id: 2, uid: "booking-2", status: BookingStatus.PENDING, recurringEventId: "series" },
      { id: 3, uid: "booking-3", status: BookingStatus.PENDING, recurringEventId: "series" },
    ]);
    // findMany runs after event creation, so cancel between the read and the writes instead.
    vi.mocked(prisma.booking.findMany).mockImplementationOnce((async () => {
      const rows = db.rows.map((row) => ({ ...row }));
      db.get(2)!.status = BookingStatus.CANCELLED;
      return rows;
    }) as never);

    await confirm(prisma, {
      status: BookingStatus.PENDING,
      recurringEventId: "series",
      requiredStatus: BookingStatus.PENDING,
    });

    expect(db.rows.map((row) => row.status)).toEqual([
      BookingStatus.ACCEPTED,
      BookingStatus.CANCELLED,
      BookingStatus.ACCEPTED,
    ]);
    expect(sendScheduledEmailsAndSMS).toHaveBeenCalledTimes(1);
    expect(eventManagerMocks.deleteEventsAndMeetings).not.toHaveBeenCalled();
  });

  it("abandons a recurring confirmation when every occurrence was cancelled in the meantime", async () => {
    const { db, prisma } = createFakePrisma([
      { id: 1, uid: "booking-1", status: BookingStatus.PENDING, recurringEventId: "series" },
      { id: 2, uid: "booking-2", status: BookingStatus.PENDING, recurringEventId: "series" },
    ]);
    vi.mocked(prisma.booking.findMany).mockImplementationOnce((async () => {
      const rows = db.rows.map((row) => ({ ...row }));
      for (const row of db.rows) row.status = BookingStatus.CANCELLED;
      return rows;
    }) as never);

    await expect(
      confirm(prisma, {
        status: BookingStatus.PENDING,
        recurringEventId: "series",
        requiredStatus: BookingStatus.PENDING,
      })
    ).rejects.toThrow("Booking is no longer awaiting confirmation");

    expect(db.rows.every((row) => row.status === BookingStatus.CANCELLED)).toBe(true);
    // The whole series is removed from the calendar, not just its first instance.
    expect(eventManagerMocks.deleteEventsAndMeetings).toHaveBeenCalledTimes(1);
    expect(eventManagerMocks.deleteEventsAndMeetings).toHaveBeenCalledWith(
      expect.objectContaining({ bookingReferences: REFERENCES, isBookingInRecurringSeries: true })
    );
    expectNothingAnnounced();
  });

  it("announces the earliest accepted occurrence when the booking acted on was cancelled meanwhile", async () => {
    const { db, prisma } = createFakePrisma([
      { id: 1, uid: "booking-1", status: BookingStatus.PENDING, recurringEventId: "series" },
      { id: 2, uid: "booking-2", status: BookingStatus.PENDING, recurringEventId: "series" },
      { id: 3, uid: "booking-3", status: BookingStatus.PENDING, recurringEventId: "series" },
    ]);
    vi.mocked(prisma.booking.findMany).mockImplementationOnce((async () => {
      const rows = db.rows.map((row) => ({ ...row }));
      db.get(1)!.status = BookingStatus.CANCELLED;
      return rows;
    }) as never);
    vi.mocked(getWebhooks).mockImplementation((async ({ triggerEvent }: { triggerEvent: string }) =>
      triggerEvent === "BOOKING_CREATED"
        ? [{ subscriberUrl: "https://hooks.example.test", secret: null, payloadTemplate: null }]
        : []) as never);

    await confirm(prisma, {
      status: BookingStatus.PENDING,
      recurringEventId: "series",
      requiredStatus: BookingStatus.PENDING,
    });

    expect(db.rows.map((row) => row.status)).toEqual([
      BookingStatus.CANCELLED,
      BookingStatus.ACCEPTED,
      BookingStatus.ACCEPTED,
    ]);
    const secondOccurrence = { uid: "booking-2", startTime: occurrenceStart(2).toISOString() };
    expect(sendScheduledEmailsAndSMS).toHaveBeenCalledWith(
      expect.objectContaining(secondOccurrence),
      undefined,
      false,
      false,
      expect.anything()
    );
    expect(scheduleNoShowTriggers).toHaveBeenCalledWith(
      expect.objectContaining({ booking: expect.objectContaining({ id: 2, uid: "booking-2" }) })
    );
    expect(sendPayload).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendPayload).mock.calls[0][4]).toEqual(
      expect.objectContaining({ ...secondOccurrence, bookingId: 2, status: "ACCEPTED" })
    );
  });

  describe("recurrence of the announced series when its first occurrence was cancelled meanwhile", () => {
    const WEEKLY = 2;
    const seriesEvt = (count: number) =>
      ({ ...evt, recurringEvent: { freq: WEEKLY, interval: 1, count } }) as unknown as CalendarEvent;

    function setUpSeries(size: number, cancelledIds: number[]) {
      const { db, prisma } = createFakePrisma(
        Array.from({ length: size }, (_, index) => ({
          id: index + 1,
          uid: `booking-${index + 1}`,
          status: BookingStatus.PENDING,
          recurringEventId: "series",
        }))
      );
      vi.mocked(prisma.booking.findMany).mockImplementationOnce((async () => {
        const rows = db.rows.map((row) => ({ ...row }));
        for (const id of cancelledIds) db.get(id)!.status = BookingStatus.CANCELLED;
        return rows;
      }) as never);
      return prisma;
    }

    function announcedRecurrence() {
      return vi.mocked(sendScheduledEmailsAndSMS).mock.calls[0][0].recurringEvent;
    }

    it("counts only the accepted occurrences when they are consecutive", async () => {
      const prisma = setUpSeries(3, [1]);

      await confirm(prisma, {
        status: BookingStatus.PENDING,
        recurringEventId: "series",
        requiredStatus: BookingStatus.PENDING,
        evt: seriesEvt(3),
      });

      // Starts on occurrence 2 and repeats twice: occurrences 2 and 3, nothing after.
      expect(vi.mocked(sendScheduledEmailsAndSMS).mock.calls[0][0].startTime).toBe(
        occurrenceStart(2).toISOString()
      );
      expect(announcedRecurrence()).toEqual(expect.objectContaining({ count: 2 }));
    });

    it("keeps the series count when a cancelled occurrence sits between accepted ones", async () => {
      const prisma = setUpSeries(4, [1, 3]);

      await confirm(prisma, {
        status: BookingStatus.PENDING,
        recurringEventId: "series",
        requiredStatus: BookingStatus.PENDING,
        evt: seriesEvt(4),
      });

      // count=2 from occurrence 2 would list 2 and 3 (cancelled) and drop 4, so the count is left alone.
      expect(announcedRecurrence()).toEqual(expect.objectContaining({ count: 4 }));
    });
  });
});
