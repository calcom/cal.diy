import { _generateMetadata } from "app/_utils";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { getServerSession } from "@calcom/features/auth/lib/getServerSession";

import { AimBrandScope } from "@components/aim/AimBrandScope";
import { buildLegacyRequest } from "@lib/buildLegacyCtx";

import { ZoomStepView } from "~/onboarding/zoom/zoom-step-view";

export const generateMetadata = async () => {
  return await _generateMetadata(
    () => "Zoom",
    () => "",
    true,
    undefined,
    "/connect-zoom"
  );
};

// The Zoom step lives under (main-nav) so the logged-in shell (rail) wraps it, which the
// /onboarding layout deliberately does not. The URL avoids /apps/<slug> (that segment is the
// generic app-store page, which must keep working) and /onboarding/* (that layout has no shell and
// is gated by the onboarding-v3 flag). Same guard as the onboarding layout: an admin impersonating
// an advisor must not drive the advisor's own Zoom OAuth.
const ServerPage = async () => {
  const session = await getServerSession({ req: buildLegacyRequest(await headers(), await cookies()) });

  if (!session?.user?.id) {
    return redirect("/auth/login");
  }
  if (session.user.impersonatedBy) {
    return redirect("/event-types");
  }

  return (
    <>
      <AimBrandScope />
      <ZoomStepView />
    </>
  );
};

export default ServerPage;
