import { describe, expect, it } from "vitest";

import { aimOwnCalendarGroupIndex, aimRestrictDestinationChoices } from "./aimDestinationChoices";

const me = "cynthia@annuitygator.com";
const ag = {
  credentialId: 220,
  primary: { integration: "google_calendar", externalId: me },
  calendars: [{ integration: "google_calendar", externalId: me, readOnly: false }],
};
const personal = {
  credentialId: 222,
  primary: { integration: "google_calendar", externalId: "personal@gmail.com" },
  calendars: [
    { integration: "google_calendar", externalId: "personal@gmail.com", readOnly: false },
    { integration: "google_calendar", externalId: me, readOnly: false },
  ],
};
const icloud = {
  credentialId: 203,
  primary: { integration: "apple_calendar", externalId: "https://caldav.icloud.com/x/" },
  calendars: [{ integration: "apple_calendar", externalId: "https://caldav.icloud.com/x/", readOnly: false }],
};

describe("aimRestrictDestinationChoices", () => {
  it("offers only the own AG calendar, from the AG account, even if listed elsewhere first", () => {
    const out = aimRestrictDestinationChoices([icloud, personal, ag], "Cynthia@AnnuityGator.com");
    expect(out).toHaveLength(1);
    expect(out[0].credentialId).toBe(220);
    expect(out[0].calendars).toEqual([{ integration: "google_calendar", externalId: me, readOnly: false }]);
  });
  it("uses a shared copy when the AG account itself is not connected", () => {
    const out = aimRestrictDestinationChoices([icloud, personal], me);
    expect(out[0].credentialId).toBe(222);
    expect(out[0].calendars?.map((c) => c.externalId)).toEqual([me]);
  });
  it("leaves users without an own Google calendar untouched (staff admins)", () => {
    const groups = [icloud, personal];
    expect(aimRestrictDestinationChoices(groups, "admin@advisorinternetmarketing.com")).toBe(groups);
    expect(aimOwnCalendarGroupIndex(groups, undefined)).toBe(-1);
  });
});
