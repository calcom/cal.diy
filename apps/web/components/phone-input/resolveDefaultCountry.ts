import { isSupportedCountry } from "libphonenumber-js";

const FALLBACK_COUNTRY = "us";

/** True when a phone value holds no digits yet, e.g. `undefined`, `""` or a lone `"+"`. */
export const isEmptyPhoneValue = (value: string | undefined): boolean => !value || !/\d/.test(value);

/** Extracts the region of a BCP 47 language tag, e.g. "nl-NL" -> "NL", "zh-Hant-TW" -> "TW". */
const getRegionFromLanguageTag = (tag: string): string | undefined => {
  try {
    return new Intl.Locale(tag).region;
  } catch {
    return undefined;
  }
};

/**
 * Picks the default phone country for the booking form.
 *
 * Priority: the GeoIP country from the server, then the first browser language that carries a
 * supported region, then "us". The browser fallback matters for self-hosted instances, where no
 * GeoIP header is usually available and the server returns an empty country code.
 *
 * @returns a lowercase ISO 3166-1 alpha-2 code, as expected by react-phone-input-2
 */
export const resolveDefaultCountry = (
  geoCountryCode: string | undefined,
  browserLanguages: readonly string[]
): string => {
  const geoCountry = geoCountryCode?.trim().toUpperCase();
  if (geoCountry && isSupportedCountry(geoCountry)) {
    return geoCountry.toLowerCase();
  }

  for (const language of browserLanguages) {
    const region = getRegionFromLanguageTag(language)?.toUpperCase();
    if (region && isSupportedCountry(region)) {
      return region.toLowerCase();
    }
  }

  return FALLBACK_COUNTRY;
};
