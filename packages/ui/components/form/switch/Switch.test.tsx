import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, test } from "vitest";

import { Switch } from "./Switch";

describe("Switch", () => {
  test("preserves caller-provided id so external label htmlFor associates with the switch", () => {
    render(
      <div>
        <Switch id="overlayCalendar" />
        <label htmlFor="overlayCalendar">Overlay my calendar</label>
      </div>
    );

    const switchEl = screen.getByRole("switch", { name: "Overlay my calendar" });
    expect(switchEl).toHaveAttribute("id", "overlayCalendar");
  });

  test("generates an id automatically when no id prop is provided", () => {
    render(<Switch label="Auto ID switch" />);

    const switchEl = screen.getByRole("switch", { name: "Auto ID switch" });
    expect(switchEl.id).toBeTruthy();
  });
});
