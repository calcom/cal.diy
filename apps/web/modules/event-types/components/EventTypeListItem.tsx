import { useCopy } from "@calcom/lib/hooks/useCopy";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import { useGetTheme } from "@calcom/lib/hooks/useTheme";
import { parseEventTypeColor } from "@calcom/lib/isEventTypeColor";
import { SchedulingType } from "@calcom/prisma/enums";
import type { RouterOutputs } from "@calcom/trpc/react";
import classNames from "@calcom/ui/classNames";
import { Badge } from "@calcom/ui/components/badge";
import { showToast } from "@calcom/ui/components/toast";
import { Tooltip } from "@calcom/ui/components/tooltip";
import Link from "next/link";
import { memo } from "react";

import EventTypeDescription from "./EventTypeDescription";

type EventTypeGroup = RouterOutputs["viewer"]["eventTypes"]["getByViewer"]["eventTypeGroups"][number];
type InfiniteEventTypeGroup =
  RouterOutputs["viewer"]["eventTypes"]["getUserEventGroups"]["eventTypeGroups"][number];
type EventType = EventTypeGroup["eventTypes"][number];
type InfiniteEventType =
  RouterOutputs["viewer"]["eventTypes"]["getEventTypesFromGroup"]["eventTypes"][number];

interface EventTypeListItemProps {
  type: EventType | InfiniteEventType;
  group: EventTypeGroup | InfiniteEventTypeGroup;
  readOnly: boolean;
  /** Public booking URL. Omitted for managed types, which have no link of their own. */
  calLink?: string;
}

// The old icon button was the only way to copy a link and advisors missed it, so the same
// copy and toast now sit as a labelled text action under the description.
const CopyEventLinkAction = ({ calLink }: { calLink: string }): JSX.Element => {
  const { t } = useLocale();
  const { copyToClipboard } = useCopy();

  return (
    <button
      type="button"
      className="mt-2 font-medium text-emphasis text-sm underline-offset-2 hover:underline"
      onClick={() => {
        showToast(t("link_copied"), "success");
        copyToClipboard(calLink);
      }}>
      {t("copy_link")}
    </button>
  );
};

const EventTypeListItemBase = ({ type, group, readOnly, calLink }: EventTypeListItemProps): JSX.Element => {
  const { t } = useLocale();
  const { resolvedTheme, forcedTheme } = useGetTheme();
  const hasDarkTheme = !forcedTheme && resolvedTheme === "dark";
  const parsedeventTypeColor = parseEventTypeColor(type.eventTypeColor);
  const eventTypeColor = parsedeventTypeColor?.[hasDarkTheme ? "darkEventTypeColor" : "lightEventTypeColor"];
  const isManagedEventType = type.schedulingType === SchedulingType.MANAGED;
  const isRoundRobinOrCollective =
    type.schedulingType === SchedulingType.ROUND_ROBIN || type.schedulingType === SchedulingType.COLLECTIVE;
  const isCurrentUserHost = "isCurrentUserHost" in type && type.isCurrentUserHost;
  const showAssignedBadge = isRoundRobinOrCollective && isCurrentUserHost;
  const durationLabel = (minutes: number): string => t("aim_duration_minutes", { count: minutes });

  const title = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="break-words font-semibold text-emphasis" data-testid={`event-type-title-${type.id}`}>
        {type.title}
      </span>
      {!isManagedEventType && type.hidden && (
        <Badge variant="warning" data-testid="hidden-badge">
          {t("hidden")}
        </Badge>
      )}
      {readOnly && (
        <Badge variant="gray" data-testid="readonly-badge">
          {t("readonly")}
        </Badge>
      )}
      {showAssignedBadge && (
        <Tooltip content={t("you_are_assigned_to_this_event")}>
          <Badge variant="blue" data-testid="assigned-badge">
            {t("assigned")}
          </Badge>
        </Tooltip>
      )}
    </div>
  );

  const slug =
    group.profile.slug && !isManagedEventType ? (
      <small className="block font-normal text-subtle leading-4" data-testid={`event-type-slug-${type.id}`}>
        {`/${group.profile.slug}/${type.slug}`}
      </small>
    ) : null;

  return (
    <div className={classNames(eventTypeColor && "-ml-3", "relative flex-1 overflow-hidden pr-4 text-sm")}>
      {eventTypeColor && (
        <div className="absolute h-full w-0.5" style={{ backgroundColor: eventTypeColor }} />
      )}
      <div className={classNames(eventTypeColor && "ml-3")}>
        {readOnly ? (
          <div>
            {title}
            {slug}
            <EventTypeDescription eventType={type} shortenDescription durationLabel={durationLabel} />
          </div>
        ) : (
          <Link href={`/event-types/${type.id}?tabName=setup`} title={type.title}>
            {title}
            {slug}
            <EventTypeDescription
              eventType={{
                ...type,
                descriptionAsSafeHTML: type.safeDescription,
              }}
              shortenDescription
              durationLabel={durationLabel}
            />
          </Link>
        )}
        {calLink && !isManagedEventType && <CopyEventLinkAction calLink={calLink} />}
      </div>
    </div>
  );
};

export const EventTypeListItem = memo(EventTypeListItemBase);
