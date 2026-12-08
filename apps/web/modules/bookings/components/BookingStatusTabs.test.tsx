import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BookingStatusTabs } from "./BookingStatusTabs";

const tabs = ["upcoming", "unconfirmed", "recurring", "past", "cancelled"].map((value) => ({
  value,
  label: value,
  dataTestId: value,
  href: `/bookings/${value}`,
}));

describe("BookingStatusTabs", () => {
  it("renders all five tabs inside a tablist", () => {
    render(<BookingStatusTabs tabs={tabs} value="upcoming" onSelect={vi.fn()} />);
    expect(screen.getByRole("tablist")).toBeTruthy();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "upcoming",
      "unconfirmed",
      "recurring",
      "past",
      "cancelled",
    ]);
  });

  it("marks only the current tab as selected", () => {
    render(<BookingStatusTabs tabs={tabs} value="recurring" onSelect={vi.fn()} />);
    const selected = screen.getAllByRole("tab").filter((tab) => tab.getAttribute("aria-selected") === "true");
    expect(selected.map((tab) => tab.textContent)).toEqual(["recurring"]);
  });

  it("reports the chosen tab on click", () => {
    const onSelect = vi.fn();
    render(<BookingStatusTabs tabs={tabs} value="upcoming" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("tab", { name: "past" }));
    expect(onSelect).toHaveBeenCalledWith(tabs[3]);
  });
});
