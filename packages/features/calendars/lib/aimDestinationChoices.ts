/**
 * AIM: where bookings may be written ("Add events to").
 *
 * Every AIM booking must land on the host's own Annuity Gator Google calendar: LDS, FUB and the
 * repair jobs read appointments from there. Upstream cal lets a user pick any writable calendar
 * of any connected account, and the AG calendar is listed once per Google account it is shared
 * with, so the picker became long and misleading (Cynthia, sandbox Dec 7: the AG calendar was
 * labelled "Cynthia -personal-", and on the same day an iCloud calendar silently became her
 * destination). Other connected calendars stay available for conflict checking; only the
 * destination choice is narrowed.
 *
 * Rule: if the user has a Google calendar whose id is their own email, that is the only choice,
 * taken from the account whose primary calendar it is when there are several. Users without one
 * (AIM staff admin accounts) keep upstream behaviour.
 */

type CalendarLike = { integration?: string | null; externalId: string; readOnly?: boolean | null };
type GroupLike = {
  primary?: { externalId?: string | null; integration?: string | null } | null;
  calendars?: CalendarLike[] | null;
};

const lower = (v: string | null | undefined) => (v ?? "").toLowerCase();

export function isAimOwnCalendar(
  cal: { integration?: string | null; externalId?: string | null },
  userEmail: string | null | undefined
): boolean {
  const email = lower(userEmail);
  return !!email && cal.integration === "google_calendar" && lower(cal.externalId) === email;
}

/** Index of the connected account that should provide the own calendar, or -1 if none. */
export function aimOwnCalendarGroupIndex(groups: GroupLike[], userEmail: string | null | undefined): number {
  const hasOwn = (g: GroupLike) => (g.calendars ?? []).some((c) => isAimOwnCalendar(c, userEmail));
  const owner = groups.findIndex(
    (g) => hasOwn(g) && isAimOwnCalendar({ integration: g.primary?.integration, externalId: g.primary?.externalId }, userEmail)
  );
  return owner >= 0 ? owner : groups.findIndex(hasOwn);
}

/** The connected calendars to offer in a destination picker. */
export function aimRestrictDestinationChoices<T extends GroupLike>(groups: T[], userEmail: string | null | undefined): T[] {
  const idx = aimOwnCalendarGroupIndex(groups, userEmail);
  if (idx < 0) return groups;
  const group = groups[idx];
  return [{ ...group, calendars: (group.calendars ?? []).filter((c) => isAimOwnCalendar(c, userEmail)) }];
}
