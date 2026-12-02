import process from "node:process";
import { getServerSession } from "@calcom/features/auth/lib/getServerSession";
import { WEBAPP_URL } from "@calcom/lib/constants";
import { defaultCookies } from "@calcom/lib/default-cookies";
import prisma from "@calcom/prisma";
import type { NextApiRequest, NextApiResponse } from "next";
import { decode } from "next-auth/jwt";

import { buildCookieString, IMPERSONATOR_SESSION_COOKIE } from "@lib/aimImpersonatorSession";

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

  const stashedToken = req.cookies[IMPERSONATOR_SESSION_COOKIE];
  const secret = process.env.NEXTAUTH_SECRET;
  if (!stashedToken || !secret) {
    return res.status(409).json({ error: "No admin session to restore" });
  }

  const adminToken = await decode({ token: stashedToken, secret }).catch(() => null);
  if (!adminToken || Number(adminToken.id) !== impersonatedBy.id || adminToken.impersonatedBy) {
    return res.status(409).json({ error: "Admin session does not match" });
  }

  const adminUser = await prisma.user.findUnique({
    where: { id: impersonatedBy.id },
    select: { role: true, locked: true },
  });
  if (!adminUser || adminUser.role !== "ADMIN" || adminUser.locked) {
    return res.status(409).json({ error: "Admin session no longer valid" });
  }

  const isSecure = WEBAPP_URL?.startsWith("https://");
  const { name, options } = defaultCookies(isSecure).sessionToken;

  res.setHeader("Set-Cookie", [
    buildCookieString(name, stashedToken, options),
    buildCookieString(IMPERSONATOR_SESSION_COOKIE, "", options, 0),
  ]);
  return res.status(200).json({ success: true });
}
