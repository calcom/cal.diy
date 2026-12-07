/**
 * AIM: the default destination calendar must be the user's own Google calendar, never an
 * iCloud/ICS calendar connected only for conflict checking (incident 2026-12-07, Cynthia's
 * test bookings went to her personal iCloud after she reconnected Google).
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@calcom/prisma", () => ({ default: {} }));

import { aimDefaultDestinationIndex } from "./getConnectedDestinationCalendars";

const apple = { primary: { integration: "apple_calendar", externalId: "https://caldav.icloud.com/x/", email: "me@icloud.com" } };
const ownGoogle = { primary: { integration: "google_calendar", externalId: "cynthia@annuitygator.com", email: "cynthia@annuitygator.com" } };
const otherGoogle = { primary: { integration: "google_calendar", externalId: "personal@gmail.com", email: "personal@gmail.com" } };

describe("aimDefaultDestinationIndex", () => {
  it("picks the own Google calendar even when iCloud was connected first", () => {
    expect(aimDefaultDestinationIndex([apple, ownGoogle], "cynthia@annuitygator.com")).toBe(1);
  });
  it("prefers the own Google calendar over another Google account", () => {
    expect(aimDefaultDestinationIndex([otherGoogle, apple, ownGoogle], "Cynthia@AnnuityGator.com")).toBe(2);
  });
  it("falls back to any Google calendar when none matches the user's email", () => {
    expect(aimDefaultDestinationIndex([apple, otherGoogle], "admin-x@advisorinternetmarketing.com")).toBe(1);
  });
  it("keeps upstream behaviour (first calendar) when there is no Google calendar", () => {
    expect(aimDefaultDestinationIndex([apple], "cynthia@annuitygator.com")).toBe(0);
  });
  it("tolerates a missing email or primary", () => {
    expect(aimDefaultDestinationIndex([{ primary: null }, otherGoogle], undefined)).toBe(1);
  });
});
