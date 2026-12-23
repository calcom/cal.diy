import prisma from "@calcom/prisma";

type SelectedCalendarWhereUnique = {
  userId: number;
  integration: string;
  externalId: string;
};

/**
 * Credential IDs currently bound to selected calendars for the given
 * external IDs, excluding the given (replacement) credential. Callers pass
 * every calendar the reconnected account can access, so a previous
 * credential is discovered even when only shared calendars were selected;
 * migration itself is restricted to invalid or verified same-account
 * credentials (see below).
 * Captured before a reconnect upserts the user-level selection so selections
 * bound to the displaced credential can be migrated afterwards.
 */
export async function getSelectedCalendarCredentialIds(
  {
    userId,
    integration,
    externalIds,
  }: { userId: number; integration: string; externalIds: string[] },
  excludeCredentialId: number
): Promise<number[]> {
  if (!externalIds.length) return [];

  const selectedCalendars = await prisma.selectedCalendar.findMany({
    where: {
      userId,
      integration,
      externalId: { in: externalIds },
      delegationCredentialId: null,
      credentialId: {
        not: null,
      },
    },
    select: {
      credentialId: true,
    },
  });

  return [
    ...new Set(
      selectedCalendars
        .map((selectedCalendar) => selectedCalendar.credentialId)
        .filter(
          (credentialId): credentialId is number =>
            credentialId !== null && credentialId !== excludeCredentialId
        )
    ),
  ];
}

/**
 * Will update all the selected calendars with the same userId, integration and externalId including user-level and event-type-level calendars with new credentialId
 *
 * By default only orphaned selections (credentialId null) are renewed. With
 * `migrateBoundSelections`, selections still bound to a displaced credential
 * are migrated too, but only when the displaced credential is marked
 * invalid or is verified to belong to the same account as the replacement.
 * A still-valid credential for a different linked account that merely
 * shares a calendar with the reconnected one keeps its selections, which
 * keep working through it and must not be transferred. Selections bound to
 * an invalid credential are already dead, so moving them to a replacement
 * that can access those calendars only restores conflict checking.
 * `verifiedAccountIdentity` names a field stored in the credential key at
 * connect time (for example the Office 365 account email or the Google
 * account ID) and the replacement account's value for it; displaced
 * credentials whose stored value matches are the same account, so their
 * selections migrate even before the old credential is marked invalid.
 * Legacy credentials without a stored identity only migrate once invalid.
 * The key itself is never selected, only matched on.
 * When `accessibleExternalIds` is
 * given, secondary selections are only migrated for calendars the
 * reconnected account can access (owned or shared with it), so selections
 * for calendars it cannot access keep their existing binding. Selections
 * bound to any other credential are never touched.
 * With `primaryRenewalRequired`, the result reports whether a selection for
 * the primary calendar itself was bound, so duplicate-recovery callers do
 * not report success when only secondary selections migrated.
 */
export async function renewSelectedCalendarCredentialId(
  selectedCalendarWhereUnique: SelectedCalendarWhereUnique,
  credentialId: number,
  options?: {
    migrateBoundSelections?: boolean;
    displacedCredentialIds?: number[];
    accessibleExternalIds?: string[];
    verifiedAccountIdentity?: { keyField: string; value: string };
    primaryRenewalRequired?: boolean;
  }
): Promise<boolean> /* True if renewed, false if not */ {
  const migrateBoundSelections = options?.migrateBoundSelections ?? false;
  // There could be multiple calendars because same combination could be used across multiple events as event-type-level calendars
  const selectedCalendars = await prisma.selectedCalendar.findMany({
    where: {
      ...selectedCalendarWhereUnique,
      ...(migrateBoundSelections
        ? {
            delegationCredentialId: null,
            OR: [{ credentialId: null }, { credentialId: { not: credentialId } }],
          }
        : { credentialId: null }),
    },
    select: {
      id: true,
      credentialId: true,
    },
  });

  const candidateCredentialIds = migrateBoundSelections
    ? [
        ...new Set(
          (options?.displacedCredentialIds ?? []).filter(
            (candidateCredentialId) => candidateCredentialId !== credentialId
          )
        ),
      ]
    : [];

  const verifiedAccountIdentity = options?.verifiedAccountIdentity;
  const displacedCredentialIds = candidateCredentialIds.length
    ? (
        await prisma.credential.findMany({
          where: {
            id: { in: candidateCredentialIds },
            userId: selectedCalendarWhereUnique.userId,
            OR: [
              { invalid: true },
              ...(verifiedAccountIdentity
                ? [
                    {
                      key: {
                        path: [verifiedAccountIdentity.keyField],
                        equals: verifiedAccountIdentity.value,
                      },
                    },
                  ]
                : []),
            ],
          },
          select: { id: true },
        })
      ).map((credential) => credential.id)
    : [];

  const selectedCalendarsToRenew = migrateBoundSelections
    ? selectedCalendars.filter(
        (selectedCalendar) =>
          selectedCalendar.credentialId === null ||
          displacedCredentialIds.includes(selectedCalendar.credentialId)
      )
    : selectedCalendars;

  if (!selectedCalendarsToRenew.length && !displacedCredentialIds.length) return false;

  // Condition each write on the credential observed during lookup so an
  // overlapping reconnect that already reassigned a row is not overwritten.
  const renewalsByCredentialId = new Map<number | null, string[]>();
  for (const selectedCalendar of selectedCalendarsToRenew) {
    const ids = renewalsByCredentialId.get(selectedCalendar.credentialId) ?? [];
    ids.push(selectedCalendar.id);
    renewalsByCredentialId.set(selectedCalendar.credentialId, ids);
  }
  let renewedCount = 0;
  let primaryRenewedCount = 0;
  for (const [observedCredentialId, ids] of renewalsByCredentialId) {
    const { count } = await prisma.selectedCalendar.updateMany({
      where: {
        id: { in: ids },
        credentialId: observedCredentialId,
      },
      data: {
        credentialId: credentialId,
      },
    });
    renewedCount += count;
    primaryRenewedCount += count;
  }

  if (displacedCredentialIds.length) {
    const { count } = await prisma.selectedCalendar.updateMany({
      where: {
        userId: selectedCalendarWhereUnique.userId,
        integration: selectedCalendarWhereUnique.integration,
        delegationCredentialId: null,
        credentialId: {
          in: displacedCredentialIds,
        },
        ...(options?.accessibleExternalIds?.length
          ? { externalId: { in: options.accessibleExternalIds } }
          : {}),
      },
      data: {
        credentialId: credentialId,
      },
    });
    renewedCount += count;
  }

  // A conditional write can lose to an overlapping reconnect and bind
  // nothing; report that so callers can clean up the unused credential.
  return options?.primaryRenewalRequired ? primaryRenewedCount > 0 : renewedCount > 0;
}
