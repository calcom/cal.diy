import { getServerSession } from "@calcom/features/auth/lib/getServerSession";
import { UserPermissionRole } from "@calcom/prisma/enums";
import { buildLegacyRequest } from "@lib/buildLegacyCtx";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

/**
 * AIM: server-side guard for /settings/developer/*. The nav entry is hidden from non-admins in
 * SettingsLayoutAppDirClient, but a typed URL would still open the pages, and the webhooks page is
 * where an advisor could delete the user-level webhook that sends their bookings to LDS.
 * While an admin impersonates an advisor the session carries the advisor's role, so this also
 * redirects; that is intended, nobody should edit an advisor's webhooks from their seat.
 */
export default async function DeveloperSettingsLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession({ req: buildLegacyRequest(await headers(), await cookies()) });
  if (session?.user?.role !== UserPermissionRole.ADMIN) {
    return redirect("/settings/my-account/profile");
  }
  return <>{children}</>;
}
