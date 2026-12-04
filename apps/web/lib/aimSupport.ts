/**
 * AIM: the one place that says who advisors contact for help inside the logged-in app.
 *
 * Advisors at cal.annuitygator.com did not know who to ask for help, and upstream's Help/Roadmap
 * links pointed at cal.com's own support (Dec 3 request from the Annuity Gator ops team). Every
 * support surface in the shell (sidebar, mobile "More", user dropdown, command bar) reads from
 * this constant, so changing the contact is a one-line edit.
 *
 * `phone` is null on purpose: the ops team gave no phone number. Set it to a display string
 * (e.g. "(602) 243 9000") and every surface starts showing a tel: link; leave it null and no
 * phone row renders anywhere.
 *
 * Only import this from logged-in shell code. It must never render on public booking pages,
 * because leads are not supposed to contact AIM support.
 */
export const AIM_SUPPORT: { email: string; phone: string | null } = {
  email: "support@annuitygator.com",
  phone: null,
};

/** AIM: mailto: link for the support address. */
export const AIM_SUPPORT_MAILTO = `mailto:${AIM_SUPPORT.email}`;

/**
 * AIM: tel: link for the support phone, or null when no phone is configured. Keeps only digits
 * and a leading "+" so a human-formatted number still dials.
 */
export const AIM_SUPPORT_TEL: string | null = AIM_SUPPORT.phone
  ? `tel:${AIM_SUPPORT.phone.replace(/[^\d+]/g, "")}`
  : null;
