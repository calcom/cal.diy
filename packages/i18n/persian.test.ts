import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const en: Record<string, string> = JSON.parse(readFileSync(new URL("./locales/en/common.json", import.meta.url), "utf8"));
const fa: Record<string, string> = JSON.parse(readFileSync(new URL("./locales/fa/common.json", import.meta.url), "utf8"));
const placeholders = (value: string) => (value.match(/\{\{[^{}]+\}\}|<\/?\d+>|\{[^{}]+\}/g) ?? []).sort();

describe("Persian translation pack", () => {
  it("only translates existing keys and preserves interpolation", () => {
    expect(Object.keys(fa).length).toBeGreaterThanOrEqual(1004);
    for (const [key, value] of Object.entries(fa)) {
      expect(typeof en[key], key).toBe("string");
      expect(value.trim(), key).not.toBe("");
      expect(placeholders(value), key).toEqual(placeholders(en[key]));
    }
  });
  it("contains the core booking controls", () => {
    for (const key of ["booking_confirmed", "booking_details", "reschedule_booking", "view_previous_month", "view_next_month", "today", "cancel", "confirm", "no_availability_in_month", "date_overrides_dialog_title"]) {
      expect(fa[key], key).toBeTruthy();
    }
  });
});
