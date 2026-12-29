"use client";

import type { EventTypeSetup, EventTypeSetupProps, FormValues } from "@calcom/features/eventtypes/lib/types";
import { MAX_EVENT_DURATION_MINUTES, MIN_EVENT_DURATION_MINUTES } from "@calcom/lib/constants";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import { SchedulingType } from "@calcom/prisma/enums";
import { trpc } from "@calcom/trpc/react";
import { Avatar } from "@calcom/ui/components/avatar";
import { Button } from "@calcom/ui/components/button";
import { Label, TextField } from "@calcom/ui/components/form";
import { useMemo, useState } from "react";
import { useFormContext } from "react-hook-form";

export type EventTeamAssignmentTabCustomClassNames = {
  wrapper?: string;
  section?: string;
};

export type EventTeamAssignmentTabProps = {
  eventType: EventTypeSetup;
  teamMembers?: EventTypeSetupProps["teamMembers"];
  team?: EventTypeSetup["team"];
  orgId?: number | null;
  customClassNames?: EventTeamAssignmentTabCustomClassNames;
};

const HOSTS_PAGE_LIMIT = 20;

export const EventTeamAssignmentTab = ({
  eventType,
  teamMembers = [],
  customClassNames,
}: EventTeamAssignmentTabProps) => {
  const { t } = useLocale();
  const formMethods = useFormContext<FormValues>();
  const hosts = formMethods.watch("hosts") ?? [];
  const defaultDuration = formMethods.watch("length") ?? eventType.length;

  const [draftValues, setDraftValues] = useState<Record<number, string>>({});
  const [errors, setErrors] = useState<Record<number, string | null>>({});

  const supportsPerHostDuration =
    eventType.schedulingType === SchedulingType.ROUND_ROBIN ||
    eventType.schedulingType === SchedulingType.COLLECTIVE;

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    trpc.viewer.eventTypes.getHostsForAssignment.useInfiniteQuery(
      {
        eventTypeId: eventType.id,
        limit: HOSTS_PAGE_LIMIT,
      },
      {
        enabled: supportsPerHostDuration && hosts.length > 0,
        getNextPageParam: (lastPage) => lastPage.nextCursor,
      }
    );

  const memberByUserId = useMemo(() => {
    const map = new Map<number, { name: string | null; email: string; avatarUrl: string | null }>();
    for (const member of teamMembers) {
      map.set(member.id, {
        name: member.name,
        email: member.email,
        avatarUrl: member.avatar || null,
      });
    }
    for (const page of data?.pages ?? []) {
      for (const host of page.hosts) {
        map.set(host.userId, {
          name: host.name,
          email: host.email,
          avatarUrl: host.avatarUrl,
        });
      }
    }
    return map;
  }, [data?.pages, teamMembers]);

  const updateHostDuration = (userId: number, duration: number | null) => {
    const currentHosts = formMethods.getValues("hosts") ?? [];
    const updatedHosts = currentHosts.map((host) => (host.userId === userId ? { ...host, duration } : host));
    formMethods.setValue("hosts", updatedHosts, { shouldDirty: true });
  };

  const handleDurationChange = (userId: number, rawValue: string) => {
    setDraftValues((prev) => ({ ...prev, [userId]: rawValue }));
    const trimmed = rawValue.trim();

    if (trimmed === "") {
      setErrors((prev) => ({ ...prev, [userId]: null }));
      updateHostDuration(userId, null);
      return;
    }

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
      setErrors((prev) => ({ ...prev, [userId]: t("host_duration_integer_error") }));
      return;
    }

    if (parsed < MIN_EVENT_DURATION_MINUTES) {
      setErrors((prev) => ({
        ...prev,
        [userId]: t("duration_min_error", { min: MIN_EVENT_DURATION_MINUTES }),
      }));
      return;
    }

    if (parsed > MAX_EVENT_DURATION_MINUTES) {
      setErrors((prev) => ({
        ...prev,
        [userId]: t("duration_max_error", { max: MAX_EVENT_DURATION_MINUTES }),
      }));
      return;
    }

    setErrors((prev) => ({ ...prev, [userId]: null }));
    updateHostDuration(userId, parsed);
  };

  const handleClearDuration = (userId: number) => {
    setDraftValues((prev) => ({ ...prev, [userId]: "" }));
    setErrors((prev) => ({ ...prev, [userId]: null }));
    updateHostDuration(userId, null);
  };

  if (!supportsPerHostDuration) {
    return (
      <div className={customClassNames?.wrapper}>
        <div className="border-subtle rounded-lg border p-6 text-sm text-default">
          {t("host_duration_unsupported_scheduling_type")}
        </div>
      </div>
    );
  }

  return (
    <div className={customClassNames?.wrapper}>
      <div className={customClassNames?.section ?? "border-subtle space-y-4 rounded-lg border p-6"}>
        <div>
          <Label className="mb-1">{t("host_duration_overrides")}</Label>
          <p className="text-subtle text-sm">
            {t("host_duration_overrides_description", { defaultDuration })}
          </p>
        </div>

        {hosts.length === 0 ? (
          <p className="text-subtle text-sm">{t("host_duration_no_hosts_assigned")}</p>
        ) : (
          <ul className="divide-subtle border-subtle divide-y rounded-md border">
            {hosts.map((host) => {
              const info = memberByUserId.get(host.userId);
              const displayName = info?.name || info?.email || String(host.userId);
              const inputValue =
                draftValues[host.userId] !== undefined
                  ? draftValues[host.userId]
                  : host.duration !== null && host.duration !== undefined
                    ? String(host.duration)
                    : "";
              const hasOverride =
                (host.duration !== null && host.duration !== undefined) || inputValue.trim() !== "";
              const fieldError = errors[host.userId];

              return (
                <li
                  key={host.userId}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar alt={displayName} imageSrc={info?.avatarUrl ?? undefined} size="sm" />
                    <div className="min-w-0">
                      <p className="text-emphasis truncate text-sm font-medium">{displayName}</p>
                      {info?.email && info.email !== displayName && (
                        <p className="text-subtle truncate text-xs">{info.email}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-1 sm:items-end">
                    <div className="flex items-center gap-2">
                      <TextField
                        type="number"
                        aria-label={t("host_duration_override_label", { name: displayName })}
                        data-testid={`host-duration-input-${host.userId}`}
                        min={MIN_EVENT_DURATION_MINUTES}
                        max={MAX_EVENT_DURATION_MINUTES}
                        step={1}
                        value={inputValue}
                        placeholder={String(defaultDuration)}
                        addOnSuffix={t("minutes")}
                        containerClassName="w-40"
                        onChange={(e) => handleDurationChange(host.userId, e.target.value)}
                      />
                      {hasOverride && (
                        <Button
                          type="button"
                          color="minimal"
                          size="sm"
                          data-testid={`host-duration-clear-${host.userId}`}
                          onClick={() => handleClearDuration(host.userId)}>
                          {t("clear")}
                        </Button>
                      )}
                    </div>
                    {fieldError && (
                      <p className="text-error text-xs" role="alert">
                        {fieldError}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {hasNextPage && (
          <Button
            type="button"
            color="secondary"
            size="sm"
            loading={isFetchingNextPage}
            onClick={() => fetchNextPage()}>
            {t("host_duration_load_more")}
          </Button>
        )}
      </div>
    </div>
  );
};

export default EventTeamAssignmentTab;
