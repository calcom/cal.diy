"use client";

import type { ReactNode } from "react";

import { useLocale } from "@calcom/lib/hooks/useLocale";

import { AIM_SUPPORT_MAILTO } from "../../lib/aimSupport";
import { AimBrandScope } from "./AimBrandScope";
import { AimLogo } from "./AimLogo";

/**
 * AIM: split layout for the signed-out advisor screens (login, logout), after the advisor app
 * mockup. A green rail on the left carries the wordmark, a serif heading and the support contact;
 * the form sits in a centered column on the right.
 *
 * Why a new component and not AuthContainer: AuthContainer is shared by the password-reset, verify
 * and other upstream auth pages, which keep their single-card look. Only the two screens an advisor
 * sees every day move to the split layout.
 *
 * The rail is desktop only. Below `lg` it is hidden and the wordmark moves above the form while the
 * support line drops under it, so a phone gets one column with the same information. The rail
 * hooks into `.aim-rail` (styles/aim-brand.css) so the text and border tokens flip to the light
 * ink the olive ground needs. The support address comes from lib/aimSupport.ts, the one place
 * that names who advisors contact.
 */
function SupportLine({ className }: { className?: string }) {
  const { t } = useLocale();
  return (
    <p className={className} data-testid="aim-auth-support">
      {t("need_help")}{" "}
      <a href={AIM_SUPPORT_MAILTO} className="font-medium underline underline-offset-4">
        {t("contact_support")}
      </a>
    </p>
  );
}

export function AimAuthSplitLayout({
  railHeading,
  railLede,
  children,
}: {
  railHeading: string;
  railLede?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full bg-default">
      <AimBrandScope />
      <aside className="aim-rail bg-cal-muted hidden w-[44%] max-w-[720px] shrink-0 flex-col justify-between px-8 py-10 lg:flex xl:px-16">
        <AimLogo variant="light" className="h-7 self-start" />
        <div>
          <h2 className="font-cal text-emphasis text-4xl leading-tight xl:text-5xl">{railHeading}</h2>
          {railLede ? <p className="text-default mt-5 max-w-md text-lg">{railLede}</p> : null}
        </div>
        <SupportLine className="text-subtle self-end text-sm" />
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 lg:hidden">
            <AimLogo variant="dark" className="h-7" />
          </div>
          {children}
          <SupportLine className="text-subtle mt-10 text-sm lg:hidden" />
        </div>
      </main>
    </div>
  );
}
