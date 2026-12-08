import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import EventTypeDescription from "./EventTypeDescription";

vi.mock("@calcom/lib/hooks/useLocale", () => ({
  useLocale: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));
vi.mock("@calcom/web/modules/bookings/components/event-meta/PriceIcon", () => ({ PriceIcon: () => null }));
vi.mock("@calcom/features/bookings/components/event-meta/Price", () => ({ Price: () => null }));

const eventType = {
  id: 1,
  length: 30,
  metadata: null,
  recurringEvent: null,
  schedulingType: null,
  requiresConfirmation: false,
  seatsPerTimeSlot: null,
  price: 0,
  currency: "usd",
} as unknown as Parameters<typeof EventTypeDescription>[0]["eventType"];

describe("EventTypeDescription duration", () => {
  it("keeps the compact 30m label for other callers by default", () => {
    render(<EventTypeDescription eventType={eventType} />);
    expect(screen.getByText("30m")).toBeTruthy();
  });

  it("uses the caller's label when durationLabel is passed", () => {
    render(<EventTypeDescription eventType={eventType} durationLabel={(minutes) => `${minutes} min`} />);
    expect(screen.getByText("30 min")).toBeTruthy();
    expect(screen.queryByText("30m")).toBeNull();
  });

  it("applies durationLabel to every option of a multiple duration type", () => {
    const multi = { ...eventType, metadata: { multipleDuration: [15, 30] } };
    render(<EventTypeDescription eventType={multi} durationLabel={(minutes) => `${minutes} min`} />);
    expect(screen.getByText("15 min")).toBeTruthy();
    expect(screen.getByText("30 min")).toBeTruthy();
  });
});
