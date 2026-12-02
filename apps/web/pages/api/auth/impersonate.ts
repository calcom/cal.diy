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
  SESSION_MAX_AGE_SECONDS,
} from "@lib/aimImpersonatorSession";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).end();
  }

  const session = await getServerSession({ req });

  // Only global instance admins can impersonate
  if (!session || session.user.role !== "ADMIN") {
    return res.status(401).json({ error: "Unauthorized: admin role required" });
  }

  const targetUserId = Number(req.body?.targetUserId);
  if (!targetUserId || isNaN(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ error: "Invalid targetUserId" });
  }

  // Prevent admins from impersonating themselves
  if (targetUserId === session.user.id) {
    return res.status(400).json({ error: "Cannot impersonate yourself" });
  }

  const [adminUser, targetUser] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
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
  // impersonating: hopping from advisor A to advisor B must keep the original admin token,
  // not A's. (That case cannot happen today because only role=ADMIN reaches this point and an
  // impersonated advisor is a USER, but the guard keeps the stash honest if that ever changes.)
  if (!session.user.impersonatedBy) {
    const adminToken = readRawSessionToken(req, name);
    if (adminToken && adminToken.length <= MAX_STASHABLE_TOKEN_LENGTH) {
      cookies.push(buildCookieString(IMPERSONATOR_SESSION_COOKIE, adminToken, options));
    }
  }

  res.setHeader("Set-Cookie", cookies);

  return res.status(200).json({ success: true });
}
