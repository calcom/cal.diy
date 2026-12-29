import type { CreateInnerContextOptions } from "../../createContext";

type CountryCodeOptions = {
  ctx: CreateInnerContextOptions;
};

/**
 * GeoIP country headers set by common hosting providers and reverse proxies, in priority order.
 * Self-hosted instances usually don't run on Vercel, so only checking `x-vercel-ip-country`
 * would always return an empty country code for them.
 */
const COUNTRY_HEADERS = ["x-vercel-ip-country", "cf-ipcountry", "cloudfront-viewer-country"] as const;

export const countryCodeHandler = async ({ ctx }: CountryCodeOptions) => {
  const headers = ctx.req?.headers;

  for (const header of COUNTRY_HEADERS) {
    const value = headers?.[header];
    const countryCode = (Array.isArray(value) ? value[0] : value)?.trim();
    if (countryCode) {
      return { countryCode };
    }
  }

  return { countryCode: "" };
};

export default countryCodeHandler;
