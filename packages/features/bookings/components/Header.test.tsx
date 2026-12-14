import { render } from "@calcom/features/bookings/Booker/__tests__/test-utils";
import { BookerLayouts } from "@calcom/prisma/zod-utils";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { screen } from "@testing-library/react";
import { vi } from "vitest";
import { Header } from "./Header";

vi.mock("@calcom/embed-core/embed-iframe", () => ({
  useIsEmbed: () => false,
}));

vi.mock("@calcom/features/bookings/hooks/useInitializeWeekStart", () => ({
  useInitializeWeekStart: vi.fn(),
}));

describe("Header layout toggle", () => {
  test("names each layout option with its translated label only", () => {
    render(
      <TooltipProvider>
        <Header
          extraDays={7}
          isMobile={false}
          enabledLayouts={[BookerLayouts.MONTH_VIEW, BookerLayouts.WEEK_VIEW, BookerLayouts.COLUMN_VIEW]}
          nextSlots={7}
          eventSlug="intro"
          isMyLink={false}
        />
      </TooltipProvider>,
      { mockStore: { layout: BookerLayouts.MONTH_VIEW } }
    );

    expect(screen.getByRole("radio", { name: "switch_monthly" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "switch_weekly" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "switch_columnview" })).toBeInTheDocument();
  });
});
