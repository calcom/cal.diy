import { describe, expect, it } from "vitest";
import { canUseSkipConfirmStep } from "./canUseSkipConfirmStep";

describe("canUseSkipConfirmStep", () => {
  it("is off when not every field is prefilled", () => {
    expect(
      canUseSkipConfirmStep({
        allFieldsPrefilled: false,
        isCaptchaEnabled: false,
        bookerState: "selecting_time",
      })
    ).toBe(false);
  });

  it("is on when every field is prefilled and captcha is disabled", () => {
    expect(
      canUseSkipConfirmStep({
        allFieldsPrefilled: true,
        isCaptchaEnabled: false,
        bookerState: "selecting_time",
      })
    ).toBe(true);
  });

  it("falls back to the booking form while the captcha token is missing", () => {
    expect(
      canUseSkipConfirmStep({
        allFieldsPrefilled: true,
        isCaptchaEnabled: true,
        captchaToken: undefined,
        bookerState: "selecting_time",
      })
    ).toBe(false);
  });

  it("is on once the captcha token is there", () => {
    expect(
      canUseSkipConfirmStep({
        allFieldsPrefilled: true,
        isCaptchaEnabled: true,
        captchaToken: "token",
        bookerState: "selecting_time",
      })
    ).toBe(true);
  });

  it("keeps the booking form open when the token arrives after it was shown", () => {
    expect(
      canUseSkipConfirmStep({
        allFieldsPrefilled: true,
        isCaptchaEnabled: true,
        captchaToken: "token",
        bookerState: "booking",
      })
    ).toBe(false);
  });
});
