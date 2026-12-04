import process from "node:process";
import { getServerSession } from "@calcom/features/auth/lib/getServerSession";
import { WEBAPP_URL } from "@calcom/lib/constants";
import { defaultCookies } from "@calcom/lib/default-cookies";
import prisma from "@calcom/prisma";
import type { NextApiRequest, NextApiResponse } from "next";
import { encode } from "next-auth/jwt";

import {
  buildCookieString,
  IMPERSONATOR_SESSION_COOKIE,
  MAX_STASHABLE_TOKEN_LENGTH,
  readRawSessionToken,
  readVerifiedImpersonatorToken,
  SESSION_MAX_AGE_SECONDS,
} from "@lib/aimImpersonatorSession";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).end();
  }

  const session = await getServerSession({ req });
  if (!session) {
    return res.status(401).json({ error: "Unauthorized: admin role required" });
  }

  // AIM: who is doing the impersonating. Normally the caller's own session, which must be an ADMIN.
  // When the caller is ALREADY impersonating someone (advisor A), the session is A's (role USER), so
  // the old check answered 401 "admin role required" and the admin was stuck (Mariana, Dec 3 retest:
  // a second click on Impersonate from a stale Users tab). Now the admin's authority comes from the
  // stashed admin token, verified the same way "Stop impersonating" verifies it, and the hop goes
  // straight to advisor B. The stash keeps the ORIGINAL admin token (it is not rewritten below), so
  // "Stop impersonating" still returns to the admin, never to A.
  const currentImpersonator = session.user.impersonatedBy;
  let impersonatorId: number;
  if (currentImpersonator) {
    const stashedAdminToken = await readVerifiedImpersonatorToken(req, currentImpersonator.id);
    if (!stashedAdminToken) {
      return res.status(401).json({ error: "Stop impersonating first, then try again" });
    }
    impersonatorId = currentImpersonator.id;
  } else {
    if (session.user.role !== "ADMIN") {
      return res.status(401).json({ error: "Unauthorized: admin role required" });
    }
    impersonatorId = session.user.id;
  }

  const targetUserId = Number(req.body?.targetUserId);
  if (!targetUserId || isNaN(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: "Invalid targetUserId" });
  }

  // Prevent admins from impersonating themselves
  if (targetUserId === impersonatorId) {
    return res.status(400).json({ error: "Cannot impersonate yourself" });
  }

  const [adminUser, targetUser] = await Promise.all([
    prisma.user.findUnique({
      where: { id: impersonatorId },
      select: { id: true, uuid: true, role: true },
    }),
    prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        uuid: true,
        email: true,
        name: true,
        username: true,
        role: true,
        locale: true,
        locked: true,
      },
    }),
  ]);

  if (!adminUser) {
    return res.status(404).json({ error: "Admin user not found" });
  }
  if (!targetUser) {
    return res.status(404).json({ error: "Target user not found" });
  }
  if (targetUser.locked) {
    return res.status(400).json({ error: "Cannot impersonate a locked user" });
  }

  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    return res.status(500).json({ error: "Server misconfiguration: missing NEXTAUTH_SECRET" });
  }

  const encodedToken = await encode({
    secret,
    token: {
      sub: String(targetUser.id),
      id: targetUser.id,
      email: targetUser.email,
      name: targetUser.name,
      username: targetUser.username,
      role: targetUser.role,
      locale: targetUser.locale ?? undefined,
      upId: `usr-${targetUser.id}`,
      impersonatedBy: {
        id: adminUser.id,
        uuid: adminUser.uuid,
        role: adminUser.role,
      },
    },
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  const isSecure = WEBAPP_URL?.startsWith("https://");
  const cookieConfig = defaultCookies(isSecure);
  const { name, options } = cookieConfig.sessionToken;

  const cookies = [buildCookieString(name, encodedToken, options)];

  // Keep the admin's own token so they can come back. Only when the admin is NOT already
  // impersonating: on an advisor A -> advisor B hop the request carries A's session token, and
  // stashing it would make "Stop impersonating" land on A. The existing stash (the admin's token,
  // verified above) is left as it is.
  if (!currentImpersonator) {
    const adminToken = readRawSessionToken(req, name);
    if (adminToken && adminToken.length <= MAX_STASHABLE_TOKEN_LENGTH) {
      cookies.push(buildCookieString(IMPERSONATOR_SESSION_COOKIE, adminToken, options));
    }
  }

  res.setHeader("Set-Cookie", cookies);

  return res.status(200).json({ success: true });
}
