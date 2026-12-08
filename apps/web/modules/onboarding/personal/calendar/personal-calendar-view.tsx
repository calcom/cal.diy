"use client";

import { useLocale } from "@calcom/lib/hooks/useLocale";
import { trpc } from "@calcom/trpc/react";
import { Button } from "@calcom/ui/components/button";
import { SkeletonText } from "@calcom/ui/components/skeleton";

import { AimOnboardingPanel } from "../../components/AimOnboardingPanel";
import { useSubmitPersonalOnboarding } from "../../hooks/useSubmitPersonalOnboarding";
import { CalendarAppCard } from "../_components/CalendarAppCard";
import { useAppInstallation } from "../_components/useAppInstallation";

type PersonalCalendarViewProps = {
  userEmail: string;
};

// userEmail stays in the props because the server page passes it; the single-panel layout has no
// place to show it.
export const PersonalCalendarView = (_props: PersonalCalendarViewProps) => {
  const { t } = useLocale();
  const { installingAppSlug, setInstallingAppSlug, createInstallHandlers } = useAppInstallation();
  const { submitPersonalOnboarding, isSubmitting } = useSubmitPersonalOnboarding();

  const queryIntegrations = trpc.viewer.apps.integrations.useQuery({
    variant: "calendar",
    onlyInstalled: false,
    sortByMostPopular: true,
    sortByInstalledFirst: true,
  });
  // Same query the settings "connected calendars" page uses; it carries each credential's calendars
  // and which ones are selected for conflict checks.
  const queryConnected = trpc.viewer.calendars.connectedCalendars.useQuery();

  const isLoading = queryIntegrations.isPending;
  const hasConnectedCalendar = (queryConnected.data?.connectedCalendars.length ?? 0) > 0;

  // The weekly calendar preview that used to sit beside the list is dropped from this step: the
  // mockup is a single column and the preview carried no function (it was decoration).
  return (
    <AimOnboardingPanel
      title={t("connect_your_calendar")}
      subtitle={t("connect_calendar_to_prevent_conflicts")}
      footer={
        <>
          {/* AIM: calendar is the only onboarding step, so there is nothing to go back to. */}
          <Button
            color="minimal"
            className="rounded-[10px]"
            onClick={() => submitPersonalOnboarding()}
            disabled={isLoading || isSubmitting}>
            {t("onboarding_skip_for_now")}
          </Button>
          <Button
            data-testid="onboarding-continue-btn"
            color="primary"
            className="rounded-[10px]"
            onClick={() => submitPersonalOnboarding()}
            loading={isSubmitting}
            disabled={isLoading || isSubmitting}>
            {t("continue")}
          </Button>
        </>
      }>
      {isLoading ? (
        <div className="flex flex-col gap-3">
          <SkeletonText className="h-24 w-full" />
          <SkeletonText className="h-16 w-full" />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {queryIntegrations.data?.items?.map((app) => (
            <CalendarAppCard
              key={app.slug}
              app={app}
              connectedCalendar={queryConnected.data?.connectedCalendars.find(
                (connected) => connected.integration.slug === app.slug
              )}
              hasConnectedCalendar={hasConnectedCalendar}
              isInstalling={installingAppSlug === app.slug}
              onInstallClick={setInstallingAppSlug}
              installOptions={createInstallHandlers(app.slug)}
            />
          ))}
        </div>
      )}
    </AimOnboardingPanel>
  );
};
