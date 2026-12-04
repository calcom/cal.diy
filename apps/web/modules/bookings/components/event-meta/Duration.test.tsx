import { render } from "@calcom/features/bookings/Booker/__tests__/test-utils";
import { useShouldShowArrows } from "@calcom/web/modules/apps/components/AllApps";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EventDuration } from "./Duration";

vi.mock("@calcom/lib/hooks/useLocale", () => ({
  useLocale: () => ({
    t: (key: string, opts?: { count?: number; unit?: string }) =>
      opts?.unit ? `${opts.count} ${opts.unit}` : key,
  }),
}));

vi.mock("@calcom/atoms/hooks/useIsPlatform", () => ({ useIsPlatform: () => false }));
vi.mock("@calcom/embed-core/embed-iframe", () => ({ useIsEmbed: () => false }));
vi.mock("@calcom/web/modules/apps/components/AllApps", () => ({ useShouldShowArrows: vi.fn() }));

const event = { length: 30, isDynamic: false, metadata: { multipleDuration: [15, 30, 60] } };

describe("EventDuration", () => {
  beforeEach(() => {
    vi.mocked(useShouldShowArrows).mockReturnValue({
      ref: { current: null },
      calculateScroll: vi.fn(),
      leftVisible: true,
      rightVisible: true,
    });
  });

  it("renders each duration as a focusable button that reports whether it is selected", () => {
    render(<EventDuration event={event} />, { mockStore: { selectedDuration: 30, state: "selecting_time" } });

    const selected = screen.getByRole("button", { name: "30 minute" });
    const unselected = screen.getByRole("button", { name: "15 minute" });

    expect(selected).toHaveAttribute("type", "button");
    expect(selected).toHaveAttribute("aria-pressed", "true");
    expect(unselected).toHaveAttribute("aria-pressed", "false");

    unselected.focus();
    expect(unselected).toHaveFocus();
  });

  it("selects a duration when its button is activated", () => {
    const setSelectedDuration = vi.fn();
    render(<EventDuration event={event} />, {
      mockStore: { selectedDuration: 30, state: "selecting_time", setSelectedDuration },
    });

    fireEvent.click(screen.getByRole("button", { name: "hour_one_short" }));

    expect(setSelectedDuration).toHaveBeenCalledWith(60);
  });

  it("gives the scroll buttons accessible names", () => {
    render(<EventDuration event={event} />, { mockStore: { selectedDuration: 30, state: "selecting_time" } });

    expect(screen.getByRole("button", { name: "scroll_durations_left" })).toHaveAttribute("type", "button");
    expect(screen.getByRole("button", { name: "scroll_durations_right" })).toHaveAttribute("type", "button");
  });
});
