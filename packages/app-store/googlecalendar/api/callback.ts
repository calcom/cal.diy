import { calendar_v3 } from "@googleapis/calendar";
import { oauth2_v2 } from "@googleapis/oauth2";
import { OAuth2Client } from "googleapis-common";
import type { NextApiRequest, NextApiResponse } from "next";

import { createGoogleCalendarServiceWithGoogleType } from "@calcom/app-store/googlecalendar/lib/CalendarService";
import { CredentialRepository } from "@calcom/features/credentials/repositories/CredentialRepository";
import { buildCredentialCreateData } from "@calcom/features/credentials/services/CredentialDataService";
import {
  getSelectedCalendarCredentialIds,
  renewSelectedCalendarCredentialId,
} from "@calcom/lib/connectedCalendar";
import {
  GOOGLE_CALENDAR_SCOPES,
  SCOPE_USERINFO_PROFILE,
  WEBAPP_URL,
  WEBAPP_URL_FOR_OAUTH,
} from "@calcom/lib/constants";
import { getSafeRedirectUrl } from "@calcom/lib/getSafeRedirectUrl";
import { HttpError } from "@calcom/lib/http-error";
import logger from "@calcom/lib/logger";
import { defaultHandler } from "@calcom/lib/server/defaultHandler";
import { defaultResponder } from "@calcom/lib/server/defaultResponder";
import { Prisma } from "@calcom/prisma/client";

import getInstalledAppPath from "../../_utils/getInstalledAppPath";
import { decodeOAuthState } from "../../_utils/oauth/decodeOAuthState";
import { updateProfilePhotoGoogle } from "../../_utils/oauth/updateProfilePhotoGoogle";
import { getGoogleAppKeys } from "../lib/getGoogleAppKeys";

const log = logger.getSubLogger({ prefix: ["app-store/googlecalendar/api/callback"] });

async function getHandler(req: NextApiRequest, res: NextApiResponse) {
  const { code } = req.query;
  const state = decodeOAuthState(req);

  if (typeof code !== "string") {
    if (state?.onErrorReturnTo || state?.returnTo) {
      res.redirect(
        getSafeRedirectUrl(state.onErrorReturnTo) ??
          getSafeRedirectUrl(state?.returnTo) ??
          `${WEBAPP_URL}/apps/installed`
      );
      return;
    }
    throw new HttpError({ statusCode: 400, message: "`code` must be a string" });
  }

  if (!req.session?.user?.id) {
    throw new HttpError({ statusCode: 401, message: "You must be logged in to do this" });
  }

  const { client_id, client_secret } = await getGoogleAppKeys();

  const redirect_uri = `${WEBAPP_URL_FOR_OAUTH}/api/integrations/googlecalendar/callback`;

  const oAuth2Client = new OAuth2Client(client_id, client_secret, redirect_uri);

  if (code) {
    const token = await oAuth2Client.getToken(code);
    const key = token.tokens;
    const grantedScopes = token.tokens.scope?.split(" ") ?? [];
    // Check if we have granted all required permissions
    const hasMissingRequiredScopes = GOOGLE_CALENDAR_SCOPES.some((scope) => !grantedScopes.includes(scope));
    if (hasMissingRequiredScopes) {
      if (!state?.fromApp) {
        throw new HttpError({
          statusCode: 400,
          message: "You must grant all permissions to use this integration",
        });
      }
      res.redirect(
        getSafeRedirectUrl(state.onErrorReturnTo) ??
          getSafeRedirectUrl(state?.returnTo) ??
          `${WEBAPP_URL}/apps/installed`
      );
      return;
    }

    oAuth2Client.setCredentials(key);

    // Stored with the credential so a later reconnect of the same Google
    // account can be verified and adopt this credential's selections even
    // before it is marked invalid. Best effort: without the profile scope
    // or if the lookup fails, migration stays restricted to invalid
    // credentials.
    let googleAccountId: string | undefined;
    if (grantedScopes.includes(SCOPE_USERINFO_PROFILE)) {
      try {
        const oauth2 = new oauth2_v2.Oauth2({ auth: oAuth2Client });
        const userDetails = await oauth2.userinfo.get();
        googleAccountId = userDetails.data?.id ?? undefined;
      } catch (error) {
        log.error("Failed to fetch Google account identity during connect", error);
      }
    }
    const verifiedAccountIdentity = googleAccountId
      ? { keyField: "google_account_id", value: googleAccountId }
      : undefined;

    const gcalCredentialData = buildCredentialCreateData({
      userId: req.session.user.id,
      key: googleAccountId ? { ...key, google_account_id: googleAccountId } : key,
      appId: "google-calendar",
      type: "google_calendar",
    });
    const gcalCredential = await CredentialRepository.create(gcalCredentialData);

    const gCalService = createGoogleCalendarServiceWithGoogleType({
      ...gcalCredential,
      user: null,
      delegatedTo: null,
    });

    const calendar = new calendar_v3.Calendar({
      auth: oAuth2Client,
    });

    const primaryCal = await gCalService.getPrimaryCalendar(calendar);

    // If we still don't have a primary calendar skip creating the selected calendar.
    // It can be toggled on later.
    if (!primaryCal?.id) {
      res.redirect(
        getSafeRedirectUrl(state?.returnTo) ??
          getInstalledAppPath({ variant: "calendar", slug: "google-calendar" })
      );
      return;
    }

    // Only attempt to update the user's profile photo if the user has granted the required scope
    if (grantedScopes.includes(SCOPE_USERINFO_PROFILE)) {
      await updateProfilePhotoGoogle(oAuth2Client, req.session.user.id);
    }

    const selectedCalendarWhereUnique = {
      userId: req.session.user.id,
      externalId: primaryCal.id,
      integration: "google_calendar",
    };

    let displacedCredentialIds: number[] = [];
    // Every calendar the reconnected account can access, owned or shared
    // with it, including hidden ones. Used to discover the previous
    // credential even when only shared calendars were selected, and to
    // scope migration so shared-calendar conflict checks survive.
    // Migration is restricted to invalid credentials and credentials
    // verified as the same Google account via the stored account ID.
    let accessibleExternalIds = [primaryCal.id];
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const accessibleIds: string[] = [];
        let pageToken: string | undefined;
        do {
          const calendarList = await calendar.calendarList.list({
            fields: "items(id),nextPageToken",
            maxResults: 250,
            pageToken,
            showHidden: true,
          });
          for (const item of calendarList.data.items ?? []) {
            if (item.id) accessibleIds.push(item.id);
          }
          pageToken = calendarList.data.nextPageToken ?? undefined;
        } while (pageToken);
        accessibleExternalIds = [...new Set([primaryCal.id, ...accessibleIds])];
        break;
      } catch (error) {
        if (attempt === 3) {
          log.error("Failed to list Google calendars during reconnect", error);
        }
      }
    }

    // Captured before the upsert rebinds the user-level selection, so
    // event-type and secondary selections bound to the previous credential
    // for this account can be migrated to the new credential below. A
    // lookup failure must not discard the newly authorized credential:
    // reconnect still succeeds, only migration is skipped.
    try {
      displacedCredentialIds = await getSelectedCalendarCredentialIds(
        {
          userId: selectedCalendarWhereUnique.userId,
          integration: selectedCalendarWhereUnique.integration,
          externalIds: accessibleExternalIds,
        },
        gcalCredential.id
      );
    } catch (error) {
      log.error("Failed to look up displaced selected calendars after Google reconnect", error);
    }

    // Wrapping in a try/catch to reduce chance of race conditions-
    // also this improves performance for most of the happy-paths.
    try {
      await gCalService.upsertSelectedCalendar({
        // First install should add a user-level selectedCalendar only.
        eventTypeId: null,
        externalId: selectedCalendarWhereUnique.externalId,
      });
    } catch (error) {
      let errorMessage = "something_went_wrong";
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        // it is possible a selectedCalendar was orphaned, in this situation-
        // we want to recover by connecting the existing selectedCalendar to the new Credential.
        if (
          await renewSelectedCalendarCredentialId(selectedCalendarWhereUnique, gcalCredential.id, {
            migrateBoundSelections: true,
            displacedCredentialIds,
            accessibleExternalIds,
            verifiedAccountIdentity,
            primaryRenewalRequired: true,
          })
        ) {
          res.redirect(
            getSafeRedirectUrl(state?.returnTo) ??
              getInstalledAppPath({ variant: "calendar", slug: "google-calendar" })
          );
          return;
        }
        // else
        errorMessage = "account_already_linked";
      }
      await CredentialRepository.deleteById({ id: gcalCredential.id });
      res.redirect(
        `${
          getSafeRedirectUrl(state?.onErrorReturnTo) ??
          getInstalledAppPath({ variant: "calendar", slug: "google-calendar" })
        }?error=${errorMessage}`
      );
      return;
    }

    try {
      await renewSelectedCalendarCredentialId(selectedCalendarWhereUnique, gcalCredential.id, {
        migrateBoundSelections: true,
        displacedCredentialIds,
        accessibleExternalIds,
        verifiedAccountIdentity,
      });
    } catch (error) {
      // The reconnect itself succeeded; failing to migrate the remaining
      // selections must not delete the new credential they may already
      // point to. Log so stranded selections can be found and repaired.
      log.error("Failed to migrate bound selected calendars after Google reconnect", error);
    }
  }

  // No need to install? Redirect to the returnTo URL
  if (!state?.installGoogleVideo) {
    res.redirect(
      getSafeRedirectUrl(state?.returnTo) ??
        getInstalledAppPath({ variant: "calendar", slug: "google-calendar" })
    );
    return;
  }

  const existingGoogleMeetCredential = await CredentialRepository.findFirstByUserIdAndType({
    userId: req.session.user.id,
    type: "google_video",
  });

  // If the user already has a google meet credential, there's nothing to do in here
  if (existingGoogleMeetCredential) {
    res.redirect(
      getSafeRedirectUrl(`${WEBAPP_URL}/apps/installed/conferencing?hl=google-meet`) ??
        getInstalledAppPath({ variant: "conferencing", slug: "google-meet" })
    );
    return;
  }

  // Create a new google meet credential
  const googleMeetCredentialData = buildCredentialCreateData({
    userId: req.session.user.id,
    type: "google_video",
    key: {},
    appId: "google-meet",
  });
  await CredentialRepository.create(googleMeetCredentialData);
  res.redirect(
    getSafeRedirectUrl(`${WEBAPP_URL}/apps/installed/conferencing?hl=google-meet`) ??
      getInstalledAppPath({ variant: "conferencing", slug: "google-meet" })
  );
}

export default defaultHandler({
  GET: Promise.resolve({ default: defaultResponder(getHandler) }),
});
