import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { InstallAppButtonWithoutPlanCheck } from "@calcom/app-store/InstallAppButtonWithoutPlanCheck";
import type { UseAddAppMutationOptions } from "@calcom/app-store/_utils/useAddAppMutation";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import { trpc } from "@calcom/trpc/react";
import type { RouterOutputs } from "@calcom/trpc/react";
import classNames from "@calcom/ui/classNames";
import type { App } from "@calcom/types/App";
import { Button } from "@calcom/ui/components/button";
import { showToast } from "@calcom/ui/components/toast";
import { CalendarIcon, CheckIcon } from "@coss/ui/icons";

type ConnectedCalendar =
  RouterOutputs["viewer"]["calendars"]["connectedCalendars"]["connectedCalendars"][number];

type AppData = {
  slug: string;
  name: string;
  description: string;
  logo: string;
  type: App["type"];
  userCredentialIds: number[];
};

type CalendarAppCardProps = {
  app: AppData;
  connectedCalendar?: ConnectedCalendar;
  /** Whether the advisor already has any calendar connected (usually the shared Google one). */
  hasConnectedCalendar: boolean;
  isInstalling: boolean;
  onInstallClick: (appSlug: string) => void;
  installOptions: UseAddAppMutationOptions;
};

// Same endpoint and body CalendarSwitch uses on the settings page, so checking or unchecking here
// writes exactly the SelectedCalendar rows the availability engine reads. CalendarSwitch renders a
// Switch, the mockup wants a checkbox, so only the control is reimplemented, not the mutation.
const CalendarCheckRow = ({
  calendar,
  integrationType,
  delegationCredentialId,
}: {
  calendar: NonNullable<ConnectedCalendar["calendars"]>[number];
  integrationType: string;
  delegationCredentialId: string | null | undefined;
}) => {
  const { t } = useLocale();
  const utils = trpc.useUtils();
  const [checked, setChecked] = useState(calendar.isSelected);
  const label = calendar.name || calendar.externalId;

  const mutation = useMutation({
    mutationFn: async ({ isOn }: { isOn: boolean }) => {
      const body = {
        integration: integrationType,
        externalId: calendar.externalId,
        ...(delegationCredentialId && { delegationCredentialId }),
        credentialId: String(calendar.credentialId),
      };
      const res = isOn
        ? await fetch("/api/availability/calendar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          })
        : await fetch(`/api/availability/calendar?${new URLSearchParams(body)}`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
          });
      if (!res.ok) throw new Error(`Could not update calendar ${calendar.externalId}`);
    },
    onSettled: async () => {
      await utils.viewer.apps.integrations.invalidate();
      await utils.viewer.calendars.connectedCalendars.invalidate();
    },
    onError: () => {
      setChecked((current) => !current);
      showToast(t("something_went_wrong"), "error");
    },
  });

  return (
    <li className="text-subtle flex items-center gap-2.5 py-1.5 text-[0.8125rem]">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-label={label}
        disabled={mutation.isPending}
        onClick={() => {
          const isOn = !checked;
          setChecked(isOn);
          mutation.mutate({ isOn });
        }}
        className={classNames(
          "grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border p-0",
          checked ? "bg-brand-default border-brand-default text-brand" : "bg-default border-emphasis"
        )}>
        <CheckIcon className={classNames("h-3 w-3", checked ? "opacity-100" : "opacity-0")} />
      </button>
      <span className="break-all">{label}</span>
    </li>
  );
};

export const CalendarAppCard = ({
  app,
  connectedCalendar,
  hasConnectedCalendar,
  isInstalling,
  onInstallClick,
  installOptions,
}: CalendarAppCardProps) => {
  const { t } = useLocale();
  const isInstalled = !!app.userCredentialIds && app.userCredentialIds.length > 0;
  const calendars = connectedCalendar?.calendars ?? [];

  return (
    <div
      className={classNames(
        "bg-default flex items-start gap-3 rounded-xl border p-4",
        isInstalled ? "border-brand-default" : "border-subtle"
      )}>
      <span
        aria-hidden="true"
        className="bg-subtle text-emphasis grid h-10 w-10 shrink-0 place-items-center rounded-[10px]">
        {app.logo ? (
          <img src={app.logo} alt="" className="h-5 w-5 rounded-sm" />
        ) : (
          <CalendarIcon className="h-5 w-5" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-default flex items-center gap-2 text-sm font-semibold">
          <span className="truncate" title={app.name}>
            {app.name}
          </span>
          {isInstalled && (
            <span className="bg-emphasis text-emphasis inline-flex items-center rounded-full px-2 py-px text-xs font-semibold">
              {t("connected")}
            </span>
          )}
        </div>
        {/* "Second calendar" only reads right once one is connected; before that the cards just
            offer Connect. */}
        {(isInstalled || hasConnectedCalendar) && (
          <p className="text-subtle mt-0.5 text-[0.8125rem]">
            {isInstalled
              ? t("aim_onboarding_google_connected_description")
              : t("aim_onboarding_second_calendar_description")}
          </p>
        )}
        {isInstalled && calendars.length > 0 && connectedCalendar && (
          <ul className="border-muted mt-3 border-t pt-2.5">
            {calendars.map((calendar) => (
              <CalendarCheckRow
                key={calendar.externalId}
                calendar={calendar}
                integrationType={connectedCalendar.integration.type}
                delegationCredentialId={connectedCalendar.delegationCredentialId}
              />
            ))}
          </ul>
        )}
      </div>
      {!isInstalled && (
        <InstallAppButtonWithoutPlanCheck
          type={app.type}
          options={installOptions}
          render={(buttonProps) => (
            <Button
              {...buttonProps}
              color="secondary"
              size="sm"
              type="button"
              loading={isInstalling || buttonProps?.loading}
              onClick={(event) => {
                // Save cookie to return to this page after OAuth
                document.cookie = `return-to=${window.location.href};path=/;max-age=3600;SameSite=Lax`;
                onInstallClick(app.slug);
                buttonProps?.onClick?.(event);
              }}>
              {t("connect")}
            </Button>
          )}
        />
      )}
    </div>
  );
};
