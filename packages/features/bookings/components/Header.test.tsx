import common from "@calcom/i18n/locales/en/common.json";
import { BookerLayouts } from "@calcom/prisma/zod-utils";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { expect, it, vi } from "vitest";
import { Header } from "./Header";

const { addToSelectedDate } = vi.hoisted(() => ({ addToSelectedDate: vi.fn() }));

vi.mock("@calcom/features/bookings/Booker/BookerStoreProvider", () => ({
  useBookerStoreContext: (select: (state: object) => unknown) =>
    select({ layout: "column_view", addToSelectedDate, setLayout: vi.fn(), setSelectedDate: vi.fn() }),
}));
vi.mock("@calcom/features/bookings/hooks/useInitializeWeekStart", () => ({
  useInitializeWeekStart: vi.fn(),
}));
vi.mock("@calcom/features/bookings/components/TimeFormatToggle", () => ({ TimeFormatToggle: () => null }));
vi.mock("@calcom/embed-core/embed-iframe", () => ({ useIsEmbed: () => false }));
vi.mock("@calcom/atoms/hooks/useIsPlatform", () => ({ useIsPlatform: () => false }));
vi.mock("@calcom/lib/hooks/useLocale", () => ({
  useLocale: () => ({ t: (key: keyof typeof common) => common[key], i18n: { language: "en" } }),
}));
vi.mock("@calcom/ui/components/button", () => ({
  Button: (props: Pick<ComponentProps<"button">, "aria-label" | "onClick" | "children">) => (
    <button type="button" aria-label={props["aria-label"]} onClick={props.onClick}>
      {props.children}
    </button>
  ),
}));

it("names the date arrows for a range and keeps their column-view step", () => {
  render(
    <Header
      enabledLayouts={[BookerLayouts.COLUMN_VIEW]}
      eventSlug="example"
      extraDays={7}
      isMobile={false}
      isMyLink={false}
      nextSlots={3}
    />
  );

  fireEvent.click(screen.getByRole("button", { name: "Previous dates" }));
  fireEvent.click(screen.getByRole("button", { name: "Next dates" }));
  expect(addToSelectedDate.mock.calls).toEqual([[-3], [3]]);
});
