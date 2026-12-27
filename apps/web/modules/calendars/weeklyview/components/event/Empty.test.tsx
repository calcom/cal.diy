import dayjs from "@calcom/dayjs";
import { CalendarStoreContext, createCalendarStore } from "@calcom/features/calendars/weeklyview/state/store";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AvailableCellsForDay } from "./Empty";

vi.mock("@calcom/features/bookings/lib", () => ({
  useTimePreferences: () => ({ timeFormat: "HH:mm" }),
}));

vi.mock("@calcom/web/modules/bookings/components/OutOfOfficeInSlots", () => ({
  OutOfOfficeInSlots: () => null,
}));

beforeEach(() => {
  vi.stubEnv("TZ", "America/New_York");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function renderParisSlot(start: Date): ReturnType<typeof vi.fn> {
  const onEmptyCellClick = vi.fn();
  const store = createCalendarStore({ onEmptyCellClick, hoverEventDuration: 30 });
  const end = dayjs(start).add(30, "minute").toDate();

  render(
    <CalendarStoreContext.Provider value={store}>
      <AvailableCellsForDay
        availableSlots={{ "2027-03-14": [{ start, end }] }}
        day={dayjs("2027-03-14")}
        startHour={0}
        timezone="Europe/Paris"
      />
    </CalendarStoreContext.Provider>
  );

  return onEmptyCellClick;
}

test("clicking a Paris slot selects the offered instant when New York changes clocks", () => {
  const start = new Date("2027-03-14T06:30:00Z");
  const onEmptyCellClick = renderParisSlot(start);

  fireEvent.click(screen.getByText("07:30"));

  expect(onEmptyCellClick).toHaveBeenCalledTimes(1);
  expect(onEmptyCellClick).toHaveBeenCalledWith(start);
  expect(screen.getByTestId("calendar-empty-cell").dataset.slot).toBe(start.toISOString());
});

test("shows a valid Paris time even when the browser skips that hour", () => {
  renderParisSlot(new Date("2027-03-14T01:30:00Z"));

  expect(screen.getByTestId("calendar-empty-cell").textContent).toBe("02:30");
});
