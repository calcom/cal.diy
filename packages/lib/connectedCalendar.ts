import prisma from "@calcom/prisma";

type SelectedCalendarWhereUnique = {
  userId: number;
  integration: string;
  externalId: string;
};

/**
 * Credential IDs currently bound to the selected calendars for a primary
 * calendar, excluding the given (replacement) credential. Captured before a
 * reconnect upserts the user-level selection so selections bound to the
 * displaced credential can be migrated afterwards.
 */
export async function getSelectedCalendarCredentialIds(
  selectedCalendarWhereUnique: SelectedCalendarWhereUnique,
  excludeCredentialId: number
): Promise<number[]> {
  const selectedCalendars = await prisma.selectedCalendar.findMany({
    where: {
      ...selectedCalendarWhereUnique,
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
 * `migrateBoundSelections`, selections for the same primary calendar that are
 * still bound to an invalid displaced credential are migrated too, along with
 * every other selection bound to that credential for the same user and
 * integration (for example secondary calendars selected for an event type).
 * Only invalid credentials are displaced: a still-valid credential that
 * selected this calendar as a shared calendar keeps its selections.
 */
export async function renewSelectedCalendarCredentialId(
  selectedCalendarWhereUnique: SelectedCalendarWhereUnique,
  credentialId: number,
  options?: {
    migrateBoundSelections?: boolean;
    displacedCredentialIds?: number[];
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
        ...new Set([
          ...(options?.displacedCredentialIds ?? []),
          ...selectedCalendars
            .map((selectedCalendar) => selectedCalendar.credentialId)
            .filter(
              (candidateCredentialId): candidateCredentialId is number =>
                candidateCredentialId !== null && candidateCredentialId !== credentialId
            ),
        ]),
      ]
    : [];

  const displacedCredentialIds = candidateCredentialIds.length
    ? (
        await prisma.credential.findMany({
          where: {
            id: { in: candidateCredentialIds },
            userId: selectedCalendarWhereUnique.userId,
            invalid: true,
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

  if (selectedCalendarsToRenew.length) {
    await prisma.selectedCalendar.updateMany({
      where: {
        id: {
          in: selectedCalendarsToRenew.map((selectedCalendar) => selectedCalendar.id),
        },
      },
      data: {
        credentialId: credentialId,
      },
    });
  }

  if (displacedCredentialIds.length) {
    await prisma.selectedCalendar.updateMany({
      where: {
        userId: selectedCalendarWhereUnique.userId,
        integration: selectedCalendarWhereUnique.integration,
        delegationCredentialId: null,
        credentialId: {
          in: displacedCredentialIds,
        },
      },
      data: {
        credentialId: credentialId,
      },
    });
  }

  return true;
}
