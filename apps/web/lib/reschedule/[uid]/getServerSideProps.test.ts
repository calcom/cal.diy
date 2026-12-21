import prismaMock from "@calcom/testing/lib/__mocks__/prisma";
import { BookingStatus } from "@calcom/prisma/enums";
import type { GetServerSidePropsContext } from "next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getServerSideProps } from "./getServerSideProps";

vi.mock("@calcom/features/auth/lib/getServerSession", () => ({
  getServerSession: vi.fn().mockResolvedValue(null),
}));

vi.mock("@calcom/features/bookings/lib/buildEventUrlFromBooking", () => ({
  buildEventUrlFromBooking: vi.fn().mockResolvedValue("http://localhost:3000/organizer/intro"),
}));

vi.mock("@calcom/features/users/repositories/UserRepository", () => ({
  UserRepository: class {
    async enrichUserWithItsProfile({ user }: { user: unknown }) {
      return user;
    }
  },
}));

const BOOKING_UID = "booking-to-reschedule";
const HOUR_IN_MS = 60 * 60 * 1000;

async function createBooking({
  eventTypeMetadata,
  lengthInMinutes,
}: {
  eventTypeMetadata: { multipleDuration?: number[] };
  lengthInMinutes: number;
}): Promise<void> {
  const organizer = await prismaMock.user.create({
    data: { id: 101, email: "organizer@example.com", username: "organizer" },
  });

  await prismaMock.eventType.create({
    data: {
      id: 1,
      title: "Intro",
      slug: "intro",
      length: 30,
      userId: organizer.id,
      metadata: eventTypeMetadata,
    },
  });

  const startTime = new Date(Date.now() + 24 * HOUR_IN_MS);
  await prismaMock.booking.create({
    data: {
      uid: BOOKING_UID,
      title: "Intro between Organizer and Booker",
      startTime,
      endTime: new Date(startTime.getTime() + lengthInMinutes * 60 * 1000),
      status: BookingStatus.ACCEPTED,
      userId: organizer.id,
      eventTypeId: 1,
    },
  });
}

async function getRedirectUrl(): Promise<URL> {
  const result = await getServerSideProps({
    req: {},
    query: { uid: BOOKING_UID },
  } as unknown as GetServerSidePropsContext);

  if (!("redirect" in result) || !result.redirect) {
    throw new Error(`Expected a redirect, got ${JSON.stringify(result)}`);
  }
  return new URL(result.redirect.destination);
}

describe("reschedule/[uid] getServerSideProps", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the booked duration when the event type offers several durations", async () => {
    await createBooking({ eventTypeMetadata: { multipleDuration: [30, 60] }, lengthInMinutes: 60 });

    const redirectUrl = await getRedirectUrl();

    expect(redirectUrl.pathname).toBe("/organizer/intro");
    expect(redirectUrl.searchParams.get("rescheduleUid")).toBe(BOOKING_UID);
    expect(redirectUrl.searchParams.get("duration")).toBe("60");
  });

  it("does not add a duration for event types with a single duration", async () => {
    await createBooking({ eventTypeMetadata: {}, lengthInMinutes: 30 });

    const redirectUrl = await getRedirectUrl();

    expect(redirectUrl.searchParams.get("rescheduleUid")).toBe(BOOKING_UID);
    expect(redirectUrl.searchParams.has("duration")).toBe(false);
  });
});
