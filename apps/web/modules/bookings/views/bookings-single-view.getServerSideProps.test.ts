import type { GetServerSidePropsContext } from "next";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetServerSession,
  mockGetBookingInfo,
  mockGetEventTypesFromDB,
  mockGetRecurringBookings,
  mockShouldHideBrandingForEvent,
  mockMaybeGetBookingUidFromSeat,
  mockPaymentFindFirst,
} = vi.hoisted(() => ({
  mockGetServerSession: vi.fn(),
  mockGetBookingInfo: vi.fn(),
  mockGetEventTypesFromDB: vi.fn(),
  mockGetRecurringBookings: vi.fn(),
  mockShouldHideBrandingForEvent: vi.fn(),
  mockMaybeGetBookingUidFromSeat: vi.fn(),
  mockPaymentFindFirst: vi.fn(),
}));

vi.mock("@calcom/features/auth/lib/getServerSession", () => ({
  getServerSession: mockGetServerSession,
}));

vi.mock("@calcom/features/bookings/lib/getBookingInfo", () => ({
  default: mockGetBookingInfo,
}));

vi.mock("@lib/booking", () => ({
  getEventTypesFromDB: mockGetEventTypesFromDB,
  getRecurringBookings: mockGetRecurringBookings,
  handleSeatsEventTypeOnBooking: vi.fn(),
}));

vi.mock("@calcom/features/profile/lib/hideBranding", () => ({
  shouldHideBrandingForEvent: mockShouldHideBrandingForEvent,
}));

vi.mock("@calcom/lib/server/maybeGetBookingUidFromSeat", () => ({
  maybeGetBookingUidFromSeat: mockMaybeGetBookingUidFromSeat,
}));

vi.mock("app/_trpc/context", () => ({
  createRouterCaller: vi.fn(),
}));

vi.mock("@calcom/prisma", () => ({
  default: {
    payment: {
      findFirst: mockPaymentFindFirst,
    },
    internalNotePreset: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

import { getServerSideProps } from "./bookings-single-view.getServerSideProps";

function makeBooking(overrides: Record<string, unknown> = {}) {
  const startTime = new Date("2027-03-01T15:15:00.000Z");
  const endTime = new Date("2027-03-01T15:30:00.000Z");
  return {
    id: 1,
    uid: "booking-uid-1",
    title: "Planning chat between Ada Host and Dee Sample",
    description: null,
    customInputs: null,
    smsReminderNumber: null,
    recurringEventId: null,
    startTime,
    endTime,
    location: "integrations:daily",
    status: "ACCEPTED",
    metadata: null,
    cancellationReason: null,
    cancelledBy: null,
    responses: {
      name: "Dee Sample",
      email: "dee@example.test",
    },
    rejectionReason: null,
    userPrimaryEmail: null,
    fromReschedule: null,
    rescheduled: false,
    rescheduledBy: null,
    user: {
      id: 10,
      name: "Ada Host",
      email: "host@example.test",
      username: "ada-host",
      timeZone: "UTC",
      avatarUrl: null,
    },
    attendees: [
      {
        name: "Dee Sample",
        email: "dee@example.test",
        timeZone: "UTC",
        phoneNumber: null,
      },
    ],
    eventTypeId: null,
    dynamicEventSlugRef: null,
    eventType: null,
    seatsReferences: [],
    tracking: null,
    assignmentReason: [],
    ...overrides,
  };
}

function makeContext(query: Record<string, string> = {}) {
  return {
    req: {},
    query: {
      uid: "booking-uid-1",
      ...query,
    },
  } as unknown as GetServerSidePropsContext;
}

function getResultProps(result: Awaited<ReturnType<typeof getServerSideProps>>) {
  if (!("props" in result) || !result.props) {
    throw new Error("Expected getServerSideProps to return props");
  }
  return result.props;
}

describe("bookings-single-view getServerSideProps", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetServerSession.mockResolvedValue(null);
    mockMaybeGetBookingUidFromSeat.mockResolvedValue({ uid: null, seatReferenceUid: null });
    mockGetRecurringBookings.mockResolvedValue(null);
    mockShouldHideBrandingForEvent.mockResolvedValue(false);
    mockPaymentFindFirst.mockResolvedValue(null);
  });

  it("preserves booking title and host profile when event type is deleted", async () => {
    const booking = makeBooking({
      eventTypeId: null,
      dynamicEventSlugRef: null,
      eventType: null,
    });
    mockGetBookingInfo.mockResolvedValue({
      bookingInfoRaw: booking,
      bookingInfo: { ...booking },
    });

    const result = await getServerSideProps(makeContext({ eventTypeSlug: "planning-chat" }));
    const props = getResultProps(result);

    expect(props.isEventTypeDeleted).toBe(true);
    expect(props.eventType.title).toBe("Planning chat between Ada Host and Dee Sample");
    expect(props.eventType.eventName).toBe("Planning chat between Ada Host and Dee Sample");
    expect(props.eventType.description).toBe("");
    expect(props.eventType.isDynamic).toBe(false);
    expect(props.eventType.length).toBe(15);
    expect(props.eventType.disableRescheduling).toBe(true);
    expect(props.profile.name).toBe("Ada Host");
    expect(props.profile.email).toBe("host@example.test");
    expect(props.profile.slug).toBe("ada-host");
    expect(props.themeBasis).toBe("ada-host");
  });

  it("uses dynamic event fallback when booking is a dynamic group booking", async () => {
    const booking = makeBooking({
      title: "Group Meeting between Ada Host and Dee Sample",
      eventTypeId: null,
      dynamicEventSlugRef: "dynamic",
      eventType: null,
    });
    mockGetBookingInfo.mockResolvedValue({
      bookingInfoRaw: booking,
      bookingInfo: { ...booking },
    });

    const result = await getServerSideProps(makeContext());
    const props = getResultProps(result);

    expect(props.isEventTypeDeleted).toBe(false);
    expect(props.eventType.isDynamic).toBe(true);
    expect(props.eventType.title).toBe("Group Meeting");
    expect(props.eventType.disableRescheduling).toBe(false);
  });

  it("loads event type from DB when eventTypeId is present", async () => {
    const booking = makeBooking({
      eventTypeId: 42,
      dynamicEventSlugRef: null,
      eventType: {
        eventName: null,
        slug: "planning-chat",
        timeZone: "UTC",
        schedulingType: null,
        hideOrganizerEmail: false,
      },
    });
    mockGetBookingInfo.mockResolvedValue({
      bookingInfoRaw: booking,
      bookingInfo: { ...booking },
    });
    mockGetEventTypesFromDB.mockResolvedValue({
      id: 42,
      title: "Planning chat",
      description: "Weekly planning",
      interfaceLanguage: null,
      length: 15,
      eventName: null,
      recurringEvent: null,
      requiresConfirmation: false,
      canSendCalVideoTranscriptionEmails: false,
      userId: 10,
      successRedirectUrl: null,
      customInputs: [],
      locations: [],
      price: 0,
      currency: "usd",
      bookingFields: [],
      allowReschedulingPastBookings: false,
      hideOrganizerEmail: false,
      disableCancelling: false,
      disableRescheduling: false,
      requiresCancellationReason: null,
      minimumRescheduleNotice: null,
      disableGuests: false,
      timeZone: "UTC",
      profile: null,
      teamId: null,
      owner: {
        id: 10,
        name: "Ada Host",
        username: "ada-host",
        hideBranding: false,
        theme: null,
        brandColor: null,
        darkBrandColor: null,
        email: "host@example.test",
        timeZone: "UTC",
        isPlatformManaged: false,
      },
      users: [],
      hosts: [],
      team: null,
      metadata: null,
      seatsPerTimeSlot: null,
      seatsShowAttendees: null,
      seatsShowAvailabilityCount: null,
      schedulingType: null,
      periodStartDate: null,
      periodEndDate: null,
      parent: null,
      isDynamic: false,
    });

    const result = await getServerSideProps(makeContext());
    const props = getResultProps(result);

    expect(mockGetEventTypesFromDB).toHaveBeenCalledWith(42);
    expect(props.isEventTypeDeleted).toBe(false);
    expect(props.eventType.title).toBe("Planning chat");
    expect(props.eventType.isDynamic).toBe(false);
  });
});
