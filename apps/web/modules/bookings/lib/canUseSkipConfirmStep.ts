import type { BookerState } from "@calcom/features/bookings/Booker/types";

type CanUseSkipConfirmStepParams = {
  /** Every booking field already has a valid value (from URL prefill etc.) */
  allFieldsPrefilled: boolean;
  /** The Turnstile captcha is enabled for this booker */
  isCaptchaEnabled: boolean;
  captchaToken?: string | null;
  bookerState: BookerState;
};

/**
 * Decides if a slot click should book directly (skip-confirm) instead of opening the booking form.
 *
 * Skip-confirm books straight from the slot list, so it can only be used once the captcha token is there.
 * Without a token we fall back to the booking form; otherwise every slot stays disabled and clicking one
 * does nothing.
 */
export const canUseSkipConfirmStep = ({
  allFieldsPrefilled,
  isCaptchaEnabled,
  captchaToken,
  bookerState,
}: CanUseSkipConfirmStepParams): boolean => {
  if (!allFieldsPrefilled) return false;
  // Keep the booking form open if the captcha token only arrives after the form was shown
  if (bookerState === "booking") return false;
  if (isCaptchaEnabled && !captchaToken) return false;
  return true;
};
