import { fireEvent, render } from "@testing-library/react";
import type React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockBookerStore, mockSetBookerStoreTimezone } = vi.hoisted(() => {
  const mockBookerStore: { timezone: string | null } = { timezone: null };
  return {
    mockBookerStore,
    mockSetBookerStoreTimezone: vi.fn((timezone: string) => {
      mockBookerStore.timezone = timezone;
    }),
  };
});

vi.mock("@calcom/atoms/timezone", () => ({
  Timezone: ({
    onChange,
    isDisabled,
  }: {
    onChange: (option: { value: string }) => void;
    isDisabled?: boolean;
  }) => (
    <button
      type="button"
      data-testid="timezone-select"
      disabled={isDisabled}
      onClick={() => onChange({ value: "America/New_York" })}
    />
  ),
}));

vi.mock("@calcom/features/bookings/Booker/BookerStoreProvider", () => ({
  useBookerStoreContext: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({
      timezone: mockBookerStore.timezone,
      setTimezone: mockSetBookerStoreTimezone,
      selectedDuration: 30,
      state: "selecting_time",
      bookingData: null,
      rescheduleUid: null,
      seatedEventData: {},
      setSeatedEventData: vi.fn(),
    }),
}));

vi.mock("@calcom/features/bookings/Booker/hooks/useBookerTime", () => ({
  useBookerTime: () => ({ timeFormat: "h:mma", timezone: "Europe/London" }),
}));

vi.mock("@calcom/features/bookings/Booker/config", () => ({
  fadeInUp: {},
}));

vi.mock("@calcom/features/bookings/Booker/utils/dates", () => ({
  FromToTime: () => null,
}));

vi.mock("@calcom/features/bookings/lib", async () => {
  const actual = await import("../../../../../packages/features/bookings/lib/timePreferences");
  return { useTimePreferences: actual.useTimePreferences };
});

vi.mock("@calcom/lib/hooks/useLocale", () => ({
  useLocale: () => ({ i18n: { language: "en" }, t: (key: string) => key }),
}));

vi.mock("@calcom/lib/markdownToSafeHTMLClient", () => ({
  markdownToSafeHTMLClient: (value: string) => value,
}));

vi.mock("@calcom/lib/timeFormat", () => ({
  TimeFormat: { TWELVE_HOUR: "h:mma", TWENTY_FOUR_HOUR: "HH:mm" },
  detectBrowserTimeFormat: "h:mma",
  setIs24hClockInLocalStorage: vi.fn(),
}));

vi.mock("@calcom/lib/timezoneConstants", () => ({
  CURRENT_TIMEZONE: "Europe/London",
}));

vi.mock("@calcom/lib/webstorage", () => ({
  localStorage: window.localStorage,
}));

vi.mock("@calcom/prisma/enums", () => ({
  EventTypeAutoTranslatedField: { DESCRIPTION: "description", TITLE: "title" },
}));

vi.mock("@calcom/web/modules/bookings/components/event-meta/Details", () => ({
  EventMetaBlock: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@calcom/web/modules/bookings/components/SeatsAvailabilityText", () => ({
  SeatsAvailabilityText: () => null,
}));

vi.mock("framer-motion", () => ({
  m: { div: "div" },
}));

vi.mock("next/dynamic", () => ({
  default: () => () => null,
}));

vi.mock("./event-meta", () => ({
  EventDetails: () => null,
  EventMembers: () => null,
  EventMetaSkeleton: () => null,
  EventTitle: () => null,
}));

vi.mock("./ScrollableWithGradients", () => ({
  ScrollableWithGradients: () => null,
}));

import { timePreferencesStore } from "../../../../../packages/features/bookings/lib/timePreferences";
import { EventMeta } from "./EventMeta";

const renderEventMeta = (event: Record<string, unknown>, isPlatform = true, hideEventTypeDetails = true) =>
  render(
    <EventMeta
      event={event as never}
      isPending={false}
      isPlatform={isPlatform}
      isPrivateLink={false}
      selectedTimeslot={null}
      hideEventTypeDetails={hideEventTypeDetails}
    />
  );

describe("EventMeta locked time zone", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBookerStore.timezone = null;
    mockSetBookerStoreTimezone.mockImplementation((timezone: string) => {
      mockBookerStore.timezone = timezone;
    });
    window.localStorage.clear();
    window.localStorage.setItem("timeOption.preferredTimeZone", "Europe/London");
    timePreferencesStore.setState({ timezone: "Europe/London" });
  });

  it.each([
    true,
    false,
  ])("applies the locked zone to the booker store without overwriting the visitor preference (isPlatform=%s)", (isPlatform) => {
    renderEventMeta(
      {
        lockTimeZoneToggleOnBookingPage: true,
        lockedTimeZone: "Asia/Kathmandu",
        schedule: { timeZone: "America/New_York" },
      },
      isPlatform
    );

    expect(mockSetBookerStoreTimezone).toHaveBeenCalledWith("Asia/Kathmandu");
    expect(timePreferencesStore.getState().timezone).toBe("Europe/London");
    expect(window.localStorage.getItem("timeOption.preferredTimeZone")).toBe("Europe/London");
  });

  it("falls back to the schedule zone when no locked zone is set, still without persisting it", () => {
    renderEventMeta({
      lockTimeZoneToggleOnBookingPage: true,
      lockedTimeZone: null,
      schedule: { timeZone: "Asia/Kathmandu" },
    });

    expect(mockSetBookerStoreTimezone).toHaveBeenCalledWith("Asia/Kathmandu");
    expect(window.localStorage.getItem("timeOption.preferredTimeZone")).toBe("Europe/London");
  });

  it("does not write a preference when the visitor has none stored", () => {
    window.localStorage.clear();

    renderEventMeta({
      lockTimeZoneToggleOnBookingPage: true,
      lockedTimeZone: "Asia/Kathmandu",
      schedule: null,
    });

    expect(mockSetBookerStoreTimezone).toHaveBeenCalledWith("Asia/Kathmandu");
    expect(window.localStorage.getItem("timeOption.preferredTimeZone")).toBeNull();
  });

  it("leaves both stores alone when the time zone is not locked", () => {
    renderEventMeta({
      lockTimeZoneToggleOnBookingPage: false,
      lockedTimeZone: "Asia/Kathmandu",
      schedule: { timeZone: "Asia/Kathmandu" },
    });

    expect(mockSetBookerStoreTimezone).not.toHaveBeenCalled();
    expect(timePreferencesStore.getState().timezone).toBe("Europe/London");
    expect(window.localStorage.getItem("timeOption.preferredTimeZone")).toBe("Europe/London");
  });

  it("reapplies the locked zone after booker store initialization clears it", () => {
    const event = {
      lockTimeZoneToggleOnBookingPage: true,
      lockedTimeZone: "Asia/Kathmandu",
      schedule: { timeZone: "America/New_York" },
    };
    const { rerender } = renderEventMeta(event);
    expect(mockSetBookerStoreTimezone).toHaveBeenCalledTimes(1);
    const makeElement = () => (
      <EventMeta
        event={event as never}
        isPending={false}
        isPlatform={true}
        isPrivateLink={false}
        selectedTimeslot={null}
        hideEventTypeDetails={true}
      />
    );
    rerender(makeElement());
    expect(mockSetBookerStoreTimezone).toHaveBeenCalledTimes(1);

    // Layout change reinitializes the store with a null zone.
    mockBookerStore.timezone = null;
    rerender(makeElement());

    expect(mockSetBookerStoreTimezone).toHaveBeenCalledTimes(2);
    expect(mockSetBookerStoreTimezone).toHaveBeenLastCalledWith("Asia/Kathmandu");
    expect(timePreferencesStore.getState().timezone).toBe("Europe/London");
    expect(window.localStorage.getItem("timeOption.preferredTimeZone")).toBe("Europe/London");
  });

  it("schedule fallback zone wins when initialization writes cal.tz into the store", () => {
    mockBookerStore.timezone = "America/New_York";

    renderEventMeta({
      lockTimeZoneToggleOnBookingPage: true,
      lockedTimeZone: null,
      schedule: { timeZone: "Asia/Kathmandu" },
    });

    expect(mockSetBookerStoreTimezone).toHaveBeenCalledWith("Asia/Kathmandu");
  });

  it("does not reapply or loop when the store already holds the locked zone", () => {
    mockBookerStore.timezone = "Asia/Kathmandu";

    renderEventMeta({
      lockTimeZoneToggleOnBookingPage: true,
      lockedTimeZone: "Asia/Kathmandu",
      schedule: null,
    });

    expect(mockSetBookerStoreTimezone).not.toHaveBeenCalled();
  });

  it("still persists a zone the visitor picks themselves through the selector", () => {
    const { getByTestId } = renderEventMeta(
      {
        lockTimeZoneToggleOnBookingPage: false,
        lockedTimeZone: null,
        schedule: null,
        schedulingType: null,
        subsetOfUsers: [],
        profile: null,
        entity: null,
        description: null,
        title: "Test",
        metadata: null,
        locations: [],
        currency: "usd",
        requiresConfirmation: false,
        recurringEvent: null,
        price: 0,
        isDynamic: false,
        fieldTranslations: [],
        autoTranslateDescriptionEnabled: false,
        enablePerHostLocations: false,
      },
      true,
      false
    );

    fireEvent.click(getByTestId("timezone-select"));

    expect(timePreferencesStore.getState().timezone).toBe("America/New_York");
    expect(window.localStorage.getItem("timeOption.preferredTimeZone")).toBe("America/New_York");
    expect(mockSetBookerStoreTimezone).toHaveBeenCalledWith("America/New_York");
  });
});
