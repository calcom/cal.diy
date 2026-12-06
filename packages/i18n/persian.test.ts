import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Catalog = { [key: string]: string | Catalog };
const en: Catalog = JSON.parse(readFileSync(new URL("./locales/en/common.json", import.meta.url), "utf8"));
const fa: Catalog = JSON.parse(readFileSync(new URL("./locales/fa/common.json", import.meta.url), "utf8"));
const placeholders = (value: string) => (value.match(/\$t\([^)]*\)|\{\{[^{}]+\}\}|<[^<>]+>|\{[^{}]+\}/g) ?? []).sort();

function verifyTranslations(source: Catalog, target: Catalog, prefix = "", complete = false) {
  if (complete) expect(Object.keys(target).sort(), prefix).toEqual(Object.keys(source).sort());
  for (const [key, value] of Object.entries(target)) {
    const path = prefix + key;
    expect(Object.hasOwn(source, key), path).toBe(true);
    const original = source[key];
    if (typeof value === "string") {
      expect(typeof original, path).toBe("string");
      expect(value.trim(), path).not.toBe("");
      expect(placeholders(value), path).toEqual(placeholders(original as string));
    } else {
      expect(typeof original, path).toBe("object");
      expect(value, path).not.toBeNull();
      verifyTranslations(original as Catalog, value, path + ".", true);
    }
  }
}

describe("Persian translation pack", () => {
  it("translates existing keys and preserves nested structure, interpolation and markup", () => {
    expect(Object.keys(fa).length).toBeGreaterThanOrEqual(2076);
    verifyTranslations(en, fa);
  });
  it("contains the core booking controls", () => {
    for (const key of ["booking_confirmed", "booking_details", "reschedule_booking", "view_previous_month", "view_next_month", "today", "cancel", "confirm", "no_availability_in_month", "date_overrides_dialog_title"]) {
      expect(fa[key], key).toBeTruthy();
    }
  });
});
