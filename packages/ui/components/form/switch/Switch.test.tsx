import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Switch } from "./Switch";

describe("Switch", () => {
  it("keeps the id given by the caller, so an outside label names it", () => {
    render(
      <>
        <Switch id="overlayCalendar" />
        <label htmlFor="overlayCalendar">Overlay my calendar</label>
      </>
    );

    const switchElement = screen.getByRole("switch");
    expect(switchElement).toHaveAttribute("id", "overlayCalendar");
    expect(screen.getByRole("switch", { name: "Overlay my calendar" })).toBe(switchElement);
  });

  it("names the switch through its own label prop when no id is given", () => {
    render(<Switch label="Hide from profile" />);

    expect(screen.getByRole("switch", { name: "Hide from profile" })).toBeInTheDocument();
  });

  it("still falls back to a generated id, unique per switch, when none is given", () => {
    render(
      <>
        <Switch label="First" />
        <Switch label="Second" />
      </>
    );

    const [first, second] = screen.getAllByRole("switch");
    expect(first.id).toBeTruthy();
    expect(second.id).toBeTruthy();
    expect(first.id).not.toBe(second.id);
  });
});
