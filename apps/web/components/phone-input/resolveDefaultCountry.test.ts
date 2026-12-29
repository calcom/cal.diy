import { describe, expect, it } from "vitest";
import { isEmptyPhoneValue, resolveDefaultCountry } from "./resolveDefaultCountry";

describe("isEmptyPhoneValue", () => {
  it("treats a missing value, an empty string and a lone plus sign as empty", () => {
    expect(isEmptyPhoneValue(undefined)).toBe(true);
    expect(isEmptyPhoneValue("")).toBe(true);
    expect(isEmptyPhoneValue("+")).toBe(true);
  });

  it("treats any value with digits as filled, including a calling code alone", () => {
    expect(isEmptyPhoneValue("+371")).toBe(false);
    expect(isEmptyPhoneValue("+447911123456")).toBe(false);
  });
});

describe("resolveDefaultCountry", () => {
  it("uses the GeoIP country when it is supported", () => {
    expect(resolveDefaultCountry("NL", ["en-US"])).toBe("nl");
  });

  it("normalizes the GeoIP country casing and whitespace", () => {
    expect(resolveDefaultCountry(" fi ", [])).toBe("fi");
  });

  it("falls back to the browser language when there is no GeoIP country (self-hosted)", () => {
    expect(resolveDefaultCountry("", ["nl-NL"])).toBe("nl");
    expect(resolveDefaultCountry(undefined, ["fi-FI"])).toBe("fi");
  });

  it("falls back to the browser language when the GeoIP country is unsupported", () => {
    // Cloudflare sends "XX" for unknown locations and "T1" for Tor
    expect(resolveDefaultCountry("XX", ["de-DE"])).toBe("de");
    expect(resolveDefaultCountry("T1", ["de-DE"])).toBe("de");
  });

  it("uses the first browser language that has a supported region", () => {
    expect(resolveDefaultCountry("", ["nl", "en", "nl-BE", "en-GB"])).toBe("be");
  });

  it("handles language tags with a script subtag", () => {
    expect(resolveDefaultCountry("", ["zh-Hant-TW"])).toBe("tw");
  });

  it("ignores malformed language tags", () => {
    expect(resolveDefaultCountry("", ["not a tag", "sv-SE"])).toBe("se");
  });

  it("defaults to us when nothing else matches", () => {
    expect(resolveDefaultCountry("", ["nl", "en"])).toBe("us");
    expect(resolveDefaultCountry(undefined, [])).toBe("us");
  });
});
