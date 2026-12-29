import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PhoneInput from "./PhoneInput";

type CountryCodeQuery = { isPending: boolean; data?: { countryCode: string } };

const { countryCodeQuery } = vi.hoisted(() => ({
  countryCodeQuery: { current: { isPending: true } as CountryCodeQuery },
}));

vi.mock("@calcom/trpc/react", () => ({
  trpc: { viewer: { public: { countryCode: { useQuery: () => countryCodeQuery.current } } } },
}));

vi.mock("@calcom/features/bookings/Booker/store", () => ({
  useBookerStore: (selector: (state: { defaultPhoneCountry: null }) => unknown) =>
    selector({ defaultPhoneCountry: null }),
}));

vi.mock("@calcom/atoms/hooks/useIsPlatform", () => ({ useIsPlatform: () => false }));

const getInput = () => screen.getByRole("textbox") as HTMLInputElement;
const digitsOf = (value: string) => value.replace(/\D/g, "");

/** Simulates the GeoIP lookup settling with no country, as on a self-hosted instance. */
const settleWithoutGeoIpCountry = () => {
  countryCodeQuery.current = { isPending: false, data: { countryCode: "" } };
};

describe("PhoneInput default country", () => {
  beforeEach(() => {
    countryCodeQuery.current = { isPending: true };
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["nl-NL"]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses the browser region for an empty input when GeoIP has no country", () => {
    const { rerender } = render(<PhoneInput name="phone" onChange={vi.fn()} />);
    expect(digitsOf(getInput().value)).toBe("1");

    settleWithoutGeoIpCountry();
    rerender(<PhoneInput name="phone" onChange={vi.fn()} />);

    expect(digitsOf(getInput().value)).toBe("31");
  });

  it("keeps a prefilled number when the default country resolves afterwards", () => {
    const onChange = vi.fn();
    const { rerender } = render(<PhoneInput name="phone" value="+447911123456" onChange={onChange} />);
    expect(digitsOf(getInput().value)).toBe("447911123456");

    settleWithoutGeoIpCountry();
    rerender(<PhoneInput name="phone" value="+447911123456" onChange={onChange} />);

    expect(digitsOf(getInput().value)).toBe("447911123456");
  });

  it("keeps a calling-code-only value when the default country resolves afterwards", () => {
    const { rerender } = render(<PhoneInput name="phone" value="+371" onChange={vi.fn()} />);
    expect(digitsOf(getInput().value)).toBe("371");

    settleWithoutGeoIpCountry();
    rerender(<PhoneInput name="phone" value="+371" onChange={vi.fn()} />);

    expect(digitsOf(getInput().value)).toBe("371");
  });
});
