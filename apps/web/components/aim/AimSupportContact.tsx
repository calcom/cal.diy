import { useLocale } from "@calcom/lib/hooks/useLocale";
import { Tooltip } from "@calcom/ui/components/tooltip";
import { MailIcon, PhoneIcon } from "@coss/ui/icons";
import { AIM_SUPPORT, AIM_SUPPORT_MAILTO, AIM_SUPPORT_TEL } from "@lib/aimSupport";

/**
 * AIM: "Need help?" support contact for advisors, rendered only inside the logged-in shell
 * (desktop sidebar and the mobile "More" page). Never mount it on public booking pages: leads
 * must not see AIM's support address.
 *
 * The address is shown as visible text, not only as a mailto: link, because many advisors use
 * webmail with no desktop mail client registered, and a bare mailto: link does nothing for them.
 * They can still read or copy the address.
 *
 * Variants:
 * - "sidebar": full card on lg screens; on md (icon-only rail) a single mail icon with a tooltip.
 * - "mobile": a row block for the mobile "More" page.
 */
export function AimSupportContact({ variant }: { variant: "sidebar" | "mobile" }) {
  const { t } = useLocale();

  const contactLines = (
    <>
      <a
        href={AIM_SUPPORT_MAILTO}
        className="mt-1 flex items-center gap-2 break-all text-default underline hover:text-emphasis">
        <MailIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {AIM_SUPPORT.email}
      </a>
      {AIM_SUPPORT_TEL && AIM_SUPPORT.phone && (
        <a
          href={AIM_SUPPORT_TEL}
          className="mt-1 flex items-center gap-2 text-default underline hover:text-emphasis">
          <PhoneIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {AIM_SUPPORT.phone}
        </a>
      )}
    </>
  );

  if (variant === "mobile") {
    return (
      <div data-testid="aim-support-contact" className="mt-4 rounded-md border border-subtle p-4 text-sm">
        <p className="font-semibold text-emphasis">{t("need_help")}</p>
        <p className="mt-1 text-subtle">{t("aim_support_contact_description")}</p>
        {contactLines}
      </div>
    );
  }

  return (
    <>
      {/* lg: full card with the visible address. */}
      <div
        data-testid="aim-support-contact"
        className="mt-3 hidden rounded-md border border-subtle px-2 py-2 text-xs lg:block">
        <p className="font-semibold text-emphasis">{t("need_help")}</p>
        {contactLines}
      </div>
      {/* md: the rail is icon-only, so show a mail icon; the tooltip carries the address. */}
      <Tooltip side="right" content={`${t("need_help")} ${AIM_SUPPORT.email}`} className="lg:hidden">
        <a
          href={AIM_SUPPORT_MAILTO}
          aria-label={`${t("need_help")} ${AIM_SUPPORT.email}`}
          className="mt-3 hidden items-center justify-center rounded-md px-2 py-1.5 text-default hover:bg-subtle hover:text-emphasis md:flex lg:hidden">
          <MailIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      </Tooltip>
    </>
  );
}
