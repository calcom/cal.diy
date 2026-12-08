"use client";

import { signOut } from "next-auth/react";
import type { ReactNode } from "react";

import { useLocale } from "@calcom/lib/hooks/useLocale";
import { AimLogo } from "@components/aim/AimLogo";

type AimOnboardingPanelProps = {
  title: string;
  subtitle: string;
  footer: ReactNode;
  children: ReactNode;
};

// The mockup's onboarding is one centred panel (wordmark, panel, "Sign out" link underneath), not
// the two-column card plus browser preview that OnboardingLayout draws for the other onboarding
// steps. A separate component keeps those steps untouched; the calendar step is the only caller.
export const AimOnboardingPanel = ({ title, subtitle, footer, children }: AimOnboardingPanelProps) => {
  const { t } = useLocale();

  return (
    <div className="bg-cal-muted flex min-h-screen w-full flex-col items-center justify-center gap-6 px-4 pb-6 pt-4 md:px-6 md:pb-8 md:pt-6">
      <AimLogo className="h-6 w-auto shrink-0" />
      <div className="border-subtle bg-default w-full max-w-[532px] rounded-2xl border px-4 pb-2 pt-4 sm:px-12 sm:pb-4 sm:pt-10">
        <h1 className="font-cal text-emphasis text-xl leading-tight">{title}</h1>
        <p className="text-subtle mb-6 mt-2 text-sm">{subtitle}</p>
        {children}
        <div className="border-muted mt-6 flex items-center justify-end gap-2 border-t py-2">{footer}</div>
      </div>
      <button
        type="button"
        onClick={() => signOut({ callbackUrl: "/auth/logout" })}
        className="text-subtle hover:text-emphasis rounded-lg px-2.5 py-1.5 text-sm hover:underline">
        {t("sign_out")}
      </button>
    </div>
  );
};
