"use client";

import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import dayjs from "@calcom/dayjs";
import { useFlagMap } from "@calcom/features/flags/context/provider";
import type { User } from "@calcom/prisma/client";
import useMeQuery from "@calcom/trpc/react/hooks/useMeQuery";

const shouldShowOnboarding = (
  user: Pick<User, "createdDate" | "completedOnboarding"> & {
    organizationId: number | null;
  }
) => {
  return (
    !user.completedOnboarding &&
    !user.organizationId &&
    dayjs(user.createdDate).isAfter(ONBOARDING_INTRODUCED_AT)
  );
};

export const ONBOARDING_INTRODUCED_AT = dayjs("September 1 2021").toISOString();

export const ONBOARDING_NEXT_REDIRECT = {
  redirect: {
    permanent: false,
    destination: "/getting-started",
  },
} as const;

export function useRedirectToOnboardingIfNeeded() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, isLoading } = useMeQuery();
  const flags = useFlagMap();
  // AIM: an admin impersonating an advisor is inspecting their setup, not onboarding them
  // (see isImpersonating in packages/features/auth/lib/onboardingUtils.ts).
  // The App Router SessionProvider gets no initial session, so on every full page load `session` is
  // undefined (status "loading") until /api/auth/session answers. viewer.me can resolve first, and
  // with session still undefined `isImpersonating` read false: an impersonated advisor with
  // completedOnboarding=false (74 of 81 on 2026-12-04) bounced the admin into "Connect your
  // calendar". Clicking Skip/Continue there then marked the ADVISOR's onboarding complete.
  // So the decision waits until the session is known.
  const { data: session, status: sessionStatus } = useSession();
  const isSessionLoading = sessionStatus === "loading";
  const isImpersonating = !!session?.user?.impersonatedBy;

  const needsEmailVerification =
    !user?.emailVerified && user?.identityProvider === "CAL" && flags["email-verification"];

  // AIM: only act when the session and viewer.me describe the same person. Right after an
  // impersonation switch (or when another tab switched identity) one of them can still be the
  // previous user's; acting on that mix is how the admin got the advisor's onboarding.
  const sessionMatchesUser = !!user && session?.user?.id === user.id;

  const shouldRedirectToOnboarding =
    user && sessionMatchesUser && !isImpersonating && shouldShowOnboarding(user);
  // Don't redirect if already on an onboarding page (works for both old [[...step]] and v3 flows)
  const isOnOnboardingPage = pathname?.startsWith("/onboarding/") || pathname?.startsWith("/getting-started");
  const canRedirect =
    !isLoading &&
    !isSessionLoading &&
    shouldRedirectToOnboarding &&
    !needsEmailVerification &&
    !isOnOnboardingPage;

  useEffect(() => {
    if (canRedirect) {
      // AIM: straight to the calendar step (see AIM_ONBOARDING_START in onboardingUtils).
      const gettingStartedPath = flags["onboarding-v3"] ? "/onboarding/personal/calendar" : "/getting-started";
      router.replace(gettingStartedPath);
    }
  }, [canRedirect, router, flags, pathname]);

  return {
    isLoading,
    shouldRedirectToOnboarding,
  };
}
