/**
 * @vitest-environment jsdom
 */
import { useOverlayCalendarStore } from "@calcom/features/bookings/Booker/components/OverlayCalendar/store";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WrappedBookerPropsMain } from "../types";
import { useOverlayCalendar } from "./useOverlayCalendar";

const { mockBookerTime } = vi.hoisted(() => ({
  mockBookerTime: { timezone: "UTC" },
}));

vi.mock("@calcom/features/bookings/Booker/hooks/useBookerTime", () => ({
  useBookerTime: () => ({ timezone: mockBookerTime.timezone }),
}));

type ConnectedCalendars = WrappedBookerPropsMain["calendars"]["connectedCalendars"];

const buildConnectedCalendars = (
  calendars: NonNullable<ConnectedCalendars[number]["calendars"]>
): ConnectedCalendars => [
  {
    credentialId: 1,
    cacheUpdatedAt: null,
    integration: { slug: "google-calendar", logo: "" },
    calendars,
  },
];

const renderOverlayCalendar = (connectedCalendars: ConnectedCalendars) => {
  const onToggleCalendar = vi.fn();
  const hook = renderHook(
    (props: { connectedCalendars: ConnectedCalendars }) =>
      useOverlayCalendar({ ...props, overlayBusyDates: undefined, onToggleCalendar }),
    { initialProps: { connectedCalendars } }
  );
  return { ...hook, onToggleCalendar };
};

describe("useOverlayCalendar", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockBookerTime.timezone = "UTC";
    useOverlayCalendarStore.setState({ overlayBusyDates: undefined });
  });

  it("starts with the calendars that are checked for conflicts", () => {
    const { result, onToggleCalendar } = renderOverlayCalendar(
      buildConnectedCalendars([
        { externalId: "primary", primary: true, isSelected: false },
        { externalId: "work", primary: false, isSelected: true },
      ])
    );

    expect(result.current.checkIsCalendarToggled("work", 1)).toBe(true);
    expect(result.current.checkIsCalendarToggled("primary", 1)).toBe(false);
    expect(onToggleCalendar).toHaveBeenCalledTimes(1);
    expect(Array.from(onToggleCalendar.mock.calls[0][0])).toEqual([{ credentialId: 1, externalId: "work" }]);
  });

  it("falls back to the primary calendar when it isn't known which calendars are checked for conflicts", () => {
    const { result } = renderOverlayCalendar(
      buildConnectedCalendars([
        { externalId: "primary", primary: true },
        { externalId: "work", primary: false },
      ])
    );

    expect(result.current.checkIsCalendarToggled("primary", 1)).toBe(true);
    expect(result.current.checkIsCalendarToggled("work", 1)).toBe(false);
  });

  it("waits for the connected calendars to load", () => {
    const { result, rerender, onToggleCalendar } = renderOverlayCalendar([]);
    expect(onToggleCalendar).not.toHaveBeenCalled();

    rerender({
      connectedCalendars: buildConnectedCalendars([{ externalId: "work", primary: false, isSelected: true }]),
    });

    expect(result.current.checkIsCalendarToggled("work", 1)).toBe(true);
    expect(onToggleCalendar).toHaveBeenCalledTimes(1);
  });

  it("keeps the calendars the user toggled before", () => {
    window.localStorage.setItem(
      "toggledConnectedCalendars",
      JSON.stringify([{ credentialId: 1, externalId: "personal" }])
    );

    const { result, onToggleCalendar } = renderOverlayCalendar(
      buildConnectedCalendars([
        { externalId: "personal", primary: false, isSelected: false },
        { externalId: "work", primary: false, isSelected: true },
      ])
    );

    expect(result.current.checkIsCalendarToggled("personal", 1)).toBe(true);
    expect(result.current.checkIsCalendarToggled("work", 1)).toBe(false);
    expect(onToggleCalendar).not.toHaveBeenCalled();
  });

  it("shifts busy dates into the effective page zone, not the visitor preference", () => {
    // Locked Tokyo page, London preference, UTC browser. A 12:00 UTC busy
    // time must render at 21:00 beside the slots, so the stored coordinate
    // shifts by the Tokyo offset.
    mockBookerTime.timezone = "Asia/Tokyo";
    const onToggleCalendar = vi.fn();
    renderHook(() =>
      useOverlayCalendar({
        connectedCalendars: [],
        overlayBusyDates: [
          { start: new Date("2026-12-30T12:00:00Z"), end: new Date("2026-12-30T13:00:00Z"), title: "Busy" },
        ],
        onToggleCalendar,
      })
    );

    const shifted = useOverlayCalendarStore.getState().overlayBusyDates;
    expect(shifted).toHaveLength(1);
    // Tests run with TZ=UTC, so the browser offset is zero.
    expect(shifted?.[0].start.toISOString()).toBe("2026-12-30T21:00:00.000Z");
    expect(shifted?.[0].end.toISOString()).toBe("2026-12-30T22:00:00.000Z");
  });

  it("reshifts busy dates when the effective zone changes", () => {
    const onToggleCalendar = vi.fn();
    const overlayBusyDates = [
      { start: new Date("2026-12-30T12:00:00Z"), end: new Date("2026-12-30T13:00:00Z"), title: "Busy" },
    ];
    const { rerender } = renderHook(() =>
      useOverlayCalendar({ connectedCalendars: [], overlayBusyDates, onToggleCalendar })
    );
    expect(useOverlayCalendarStore.getState().overlayBusyDates?.[0].start.toISOString()).toBe(
      "2026-12-30T12:00:00.000Z"
    );

    // Visitor picks Kathmandu on an unlocked page, or a locked event loads.
    mockBookerTime.timezone = "Asia/Kathmandu";
    rerender();

    expect(useOverlayCalendarStore.getState().overlayBusyDates?.[0].start.toISOString()).toBe(
      "2026-12-30T17:45:00.000Z"
    );
  });
});
