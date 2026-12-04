// AIM: shared rule for "no connecting apps while impersonating".
//
// What: an admin impersonating an advisor (Settings > Admin > Users > Impersonate) may not install
// or connect apps or calendars for that advisor. Removing an app stays allowed.
//
// Why: OAuth installs (Zoom, Google Calendar/Meet) connect whatever account the browser is signed
// in to, and while impersonating that browser is the ADMIN's. Installing Zoom as the advisor would
// attach the admin's Zoom account to the advisor, so the advisor's meetings would be created on
// the admin's Zoom (tester question, 2026-12-03). Password/URL apps (Apple, ICS feed) are blocked
// too so connecting a calendar is always something the advisor does from their own computer.
//
// Removing stays allowed on purpose: it never attaches a foreign account, and it is how an admin
// cleans up a connection that was made by mistake. The advisor can reconnect at any time.
//
// Pure module (no server imports) so the API route, tRPC and client code can all use it.

export const AIM_IMPERSONATION_CONNECT_BLOCKED_MESSAGE =
  "Apps can't be connected while impersonating. Ask the advisor to connect it from their own computer.";

/** True when the session belongs to an admin impersonating someone (see getServerSession). */
export function isImpersonatedSessionUser(
  user: { impersonatedBy?: { id: number } | null } | null | undefined
): boolean {
  return !!user?.impersonatedBy?.id;
}
