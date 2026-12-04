import process from "node:process";
import prisma from "@calcom/prisma";
import type { NextApiRequest } from "next";
import { decode } from "next-auth/jwt";

export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

/**
 * AIM: cookie that keeps the admin's own session token while they impersonate someone, so
 * "Stop impersonating" can hand it back (pages/api/auth/stop-impersonating.ts) instead of signing
 * the admin out. Ops staff jump from advisor to advisor and had to log in again each time
 * (sandbox finding 16, follow-up 2). httpOnly like the session cookie, so page scripts never see it.
 */
export const IMPERSONATOR_SESSION_COOKIE = "aim-impersonator-session";

// Browsers drop cookies over ~4096 bytes. A session JWE is normally ~1-2 KB; if it is ever
// bigger we skip the stash and "Stop impersonating" falls back to signing out (old behavior).
export const MAX_STASHABLE_TOKEN_LENGTH = 3800;

/**
 * Reads the caller's raw session token, or null when it is missing or was split by next-auth into
 * `<name>.0`, `<name>.1`, ... chunks (tokens over 4 KB). A chunked token is not stashed: restoring it
 * as one cookie next to the leftover chunks would hand next-auth a corrupt token.
 */
export function readRawSessionToken(req: NextApiRequest, cookieName: string): string | null {
  return req.cookies[cookieName] || null;
}

export function buildCookieString(
  name: string,
  value: string,
  options: {
    httpOnly?: boolean;
    sameSite?: boolean | "lax" | "strict" | "none";
    secure?: boolean;
    domain?: string;
    path?: string;
  },
  maxAgeSeconds: number = SESSION_MAX_AGE_SECONDS
): string {
  let cookie = `${name}=${value}`;
  if (options.path) cookie += `; Path=${options.path}`;
  if (options.httpOnly) cookie += "; HttpOnly";
  if (options.sameSite) {
    // CookieSerializeOptions allows sameSite: true, which maps to "Strict".
    cookie += `; SameSite=${options.sameSite === true ? "Strict" : options.sameSite}`;
  }
  if (options.secure) cookie += "; Secure";
  if (options.domain) cookie += `; Domain=${options.domain}`;
  cookie += `; Max-Age=${maxAgeSeconds}`;
  return cookie;
}


/**
 * AIM: returns the admin's stashed session token when it can be trusted, else null.
 *
 * Trusted means: the cookie decodes with NEXTAUTH_SECRET (this app minted it and it has not
 * expired), it is a plain (not impersonated) session of `expectedAdminId` (the id recorded in the
 * current session's `impersonatedBy`), and that user is still an unlocked ADMIN in the database.
 *
 * Shared by /api/auth/stop-impersonating (hand the admin their session back) and
 * /api/auth/impersonate (let an admin hop from advisor A straight to advisor B: the request then
 * carries A's session, so the admin's authority has to come from the stash, not the session).
 */
export async function readVerifiedImpersonatorToken(
  req: NextApiRequest,
  expectedAdminId: number
): Promise<string | null> {
  const stashedToken = req.cookies[IMPERSONATOR_SESSION_COOKIE];
  const secret = process.env.NEXTAUTH_SECRET;
  if (!stashedToken || !secret) return null;

  const adminToken = await decode({ token: stashedToken, secret }).catch(() => null);
  if (!adminToken || Number(adminToken.id) !== expectedAdminId || adminToken.impersonatedBy) {
    return null;
  }

  const adminUser = await prisma.user.findUnique({
    where: { id: expectedAdminId },
    select: { role: true, locked: true },
  });
  if (!adminUser || adminUser.role !== "ADMIN" || adminUser.locked) return null;

  return stashedToken;
}
