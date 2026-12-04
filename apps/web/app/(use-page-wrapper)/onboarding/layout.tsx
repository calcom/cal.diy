import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { getServerSession } from "@calcom/features/auth/lib/getServerSession";
import { FeaturesRepository } from "@calcom/features/flags/features.repository";
import { prisma } from "@calcom/prisma";

import { AimBrandScope } from "@components/aim/AimBrandScope";
import { buildLegacyRequest } from "@lib/buildLegacyCtx";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  // AIM: never show an advisor's onboarding to an admin who is impersonating them. "Skip for now"
  // and "Continue" both save completedOnboarding=true on the ADVISOR (useSubmitPersonalOnboarding),
  // which happened to brandon-robinson in the Dec 3 retest. Client redirects, old links and the back
  // button can all still land here, so the guard lives on the server.
  const session = await getServerSession({ req: buildLegacyRequest(await headers(), await cookies()) });
  if (session?.user?.impersonatedBy) {
    redirect("/event-types");
  }

  const featuresRepository = new FeaturesRepository(prisma);
  const isOnboardingV3Enabled = await featuresRepository.checkIfFeatureIsEnabledGlobally("onboarding-v3");

  if (!isOnboardingV3Enabled) {
    redirect("/getting-started");
  }

  return (
    <>
      <AimBrandScope />
      {children}
    </>
  );
}
