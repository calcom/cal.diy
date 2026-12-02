import type { NextApiRequest } from "next";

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

