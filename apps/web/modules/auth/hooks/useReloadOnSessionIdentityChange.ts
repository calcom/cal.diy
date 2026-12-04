"use client";

import { useSession } from "next-auth/react";
import { useEffect, useRef } from "react";

/**
 * AIM: reloads the page when the signed-in identity changes under it.
 *
 * Impersonation ("Impersonate" / "Stop impersonating") swaps the session cookie with a plain fetch,
 * which next-auth does not broadcast to other tabs. Every other open tab keeps the previous user's
 * client state (tRPC caches, banners, nav) until its SessionProvider refetches on focus, and then it
 * shows a mix of two people: the admin's page with the advisor's session, or the reverse. In the
 * Dec 3 retest that looked like cal "switching back and forth between her page and the advisor's".
 *
 * The identity is the user id plus who is impersonating them. The first authenticated value seen
 * is the baseline; when a later refetch reports a different one, a full reload rebuilds the tab as
 * the current identity. Sign-out (status "unauthenticated") is left to the existing
 * redirect-to-login hook.
 */
export function useReloadOnSessionIdentityChange() {
  const { data: session, status } = useSession();
  const baseline = useRef<string | null>(null);

  const identity =
    status === "authenticated" && session?.user?.id
      ? `${session.user.id}:${session.user.impersonatedBy?.id ?? ""}`
      : null;

  useEffect(() => {
    if (!identity) return;
    if (baseline.current === null) {
      baseline.current = identity;
      return;
    }
    if (baseline.current !== identity) {
      window.location.reload();
    }
  }, [identity]);
}
