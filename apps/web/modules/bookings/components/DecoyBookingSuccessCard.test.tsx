import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DecoyBookingSuccessCard } from "./DecoyBookingSuccessCard";

const props = {
  title: "15 min intro",
  formattedDate: "Monday, 1 March 2027",
  formattedTime: "10:15",
  endTime: "10:30",
  formattedTimeZone: "Europe/London",
  hostName: "Ada Host",
  hostEmail: "ada@example.com",
  attendeeName: "Kim Attendee",
  attendeeEmail: "kim@example.com",
  location: "Cal Video",
};

afterEach(cleanup);

describe("DecoyBookingSuccessCard", () => {
  it("exposes the confirmation to assistive technology", () => {
    render(<DecoyBookingSuccessCard {...props} />);

    // The heading is only reachable by role if no ancestor is aria-hidden (see #30738).
    expect(screen.getByRole("heading", { name: "meeting_is_scheduled" })).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("exposes the booking details to assistive technology", () => {
    render(<DecoyBookingSuccessCard {...props} />);

    const dialog = screen.getByRole("dialog");
    for (const detail of [props.title, props.formattedDate, props.hostName, props.attendeeName]) {
      expect(dialog).toHaveTextContent(detail);
    }
  });

  it("leaves no aria-hidden ancestor above the dialog", () => {
    render(<DecoyBookingSuccessCard {...props} />);

    // Decorative icons inside the dialog are allowed to be aria-hidden; an ancestor is not,
    // because it hides the whole confirmation.
    const hiddenAncestors: string[] = [];
    for (let element = screen.getByRole("dialog").parentElement; element; element = element.parentElement) {
      if (element.getAttribute("aria-hidden") === "true") {
        hiddenAncestors.push(element.className || element.tagName);
      }
    }

    expect(hiddenAncestors).toEqual([]);
  });
});
