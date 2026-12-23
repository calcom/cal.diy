import prisma from "@calcom/prisma";

type SelectedCalendarWhereUnique = {
  userId: number;
  integration: string;
  externalId: string;
};

/**
 * Credential IDs currently bound to selected calendars for the given
 * external IDs, excluding the given (replacement) credential. Callers pass
 * only calendars owned by the reconnected account, so a previous credential
 * is discovered even when its primary calendar was never selected.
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
 * are migrated too. Displaced credentials must be verified by the caller as
 * belonging to the reconnected account (for Google, discovered through
 * calendars that account owns); migration does not depend on the old
 * credential already being marked invalid. When `accessibleExternalIds` is
 * given, secondary selections are only migrated for calendars the
 * reconnected account can access (owned or shared with it), so selections
 * for calendars it cannot access keep their existing binding. Selections
 * bound to any other credential are never touched.
 */
export async function renewSelectedCalendarCredentialId(
  selectedCalendarWhereUnique: SelectedCalendarWhereUnique,
  credentialId: number,
  options?: {
    migrateBoundSelections?: boolean;
    displacedCredentialIds?: number[];
    accessibleExternalIds?: string[];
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

  const displacedCredentialIds = candidateCredentialIds.length
    ? (
        await prisma.credential.findMany({
          where: {
            id: { in: candidateCredentialIds },
            userId: selectedCalendarWhereUnique.userId,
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
  return renewedCount > 0;
}
