import type { IncomingHttpHeaders } from "node:http";
import { describe, expect, it } from "vitest";
import type { CreateInnerContextOptions } from "../../createContext";
import { countryCodeHandler } from "./countryCode.handler";

const callWithHeaders = (headers: IncomingHttpHeaders) =>
  countryCodeHandler({ ctx: { req: { headers } } as unknown as CreateInnerContextOptions });

describe("countryCodeHandler", () => {
  it("reads the Vercel GeoIP header", async () => {
    expect(await callWithHeaders({ "x-vercel-ip-country": "NL" })).toEqual({ countryCode: "NL" });
  });

  it("falls back to the Cloudflare GeoIP header", async () => {
    expect(await callWithHeaders({ "cf-ipcountry": "FI" })).toEqual({ countryCode: "FI" });
  });

  it("falls back to the CloudFront GeoIP header", async () => {
    expect(await callWithHeaders({ "cloudfront-viewer-country": "DE" })).toEqual({ countryCode: "DE" });
  });

  it("prefers the Vercel header when several are present", async () => {
    expect(await callWithHeaders({ "x-vercel-ip-country": "NL", "cf-ipcountry": "BE" })).toEqual({
      countryCode: "NL",
    });
  });

  it("skips empty header values", async () => {
    expect(await callWithHeaders({ "x-vercel-ip-country": " ", "cf-ipcountry": "FI" })).toEqual({
      countryCode: "FI",
    });
  });

  it("uses the first value of an array header", async () => {
    expect(
      await callWithHeaders({ "x-vercel-ip-country": ["NL", "BE"] } as unknown as IncomingHttpHeaders)
    ).toEqual({ countryCode: "NL" });
  });

  it("returns an empty country code when no GeoIP header is present", async () => {
    expect(await callWithHeaders({})).toEqual({ countryCode: "" });
  });

  it("returns an empty country code when there is no request", async () => {
    expect(await countryCodeHandler({ ctx: {} as CreateInnerContextOptions })).toEqual({ countryCode: "" });
  });
});
