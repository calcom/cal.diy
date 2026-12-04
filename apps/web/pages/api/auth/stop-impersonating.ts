import { getServerSession } from "@calcom/features/auth/lib/getServerSession";
import { WEBAPP_URL } from "@calcom/lib/constants";
import { defaultCookies } from "@calcom/lib/default-cookies";
import type { NextApiRequest, NextApiResponse } from "next";

import {
  buildCookieString,
  IMPERSONATOR_SESSION_COOKIE,
  readVerifiedImpersonatorToken,
} from "@lib/aimImpersonatorSession";

/**
 * AIM: ends an impersonation by handing the admin back their own session, which
 * pages/api/auth/impersonate.ts kept in an httpOnly cookie. Upstream's only way out was signOut(),
 * which logged the admin out every time (sandbox finding 16, follow-up 2).
 *
 * The stashed token is only trusted after it decodes with NEXTAUTH_SECRET (so it is a token this
 * app minted and it has not expired), belongs to the admin recorded in the current session's
 * `impersonatedBy`, and that user is still an ADMIN in the database. Any failure answers 409 and the
 * caller falls back to signing out, which is the old, safe behavior.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).end();
  }

  const session = await getServerSession({ req });
  const impersonatedBy = session?.user.impersonatedBy;
  if (!session || !impersonatedBy) {
    return res.status(400).json({ error: "Not impersonating" });
  }

  // AIM: same checks as before, now shared with /api/auth/impersonate (advisor-to-advisor hop).
  const stashedToken = await readVerifiedImpersonatorToken(req, impersonatedBy.id);
  if (!stashedToken) {
    return res.status(409).json({ error: "No valid admin session to restore" });
  }

  const isSecure = WEBAPP_URL?.startsWith("https://");
  const { name, options } = defaultCookies(isSecure).sessionToken;

  res.setHeader("Set-Cookie", [
    buildCookieString(name, stashedToken, options),
    buildCookieString(IMPERSONATOR_SESSION_COOKIE, "", options, 0),
  ]);
  return res.status(200).json({ success: true });
}
