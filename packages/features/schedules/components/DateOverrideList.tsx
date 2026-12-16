import { noop } from "@tanstack/react-table";
import { formatInTimeZone } from "date-fns-tz";

import { useIsPlatform } from "@calcom/atoms/hooks/useIsPlatform";
import dayjs from "@calcom/dayjs";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import type { TimeRange, WorkingHours } from "@calcom/types/schedule";
import { Button } from "@calcom/ui/components/button";
import { DialogTrigger } from "@calcom/ui/components/dialog";
import { Tooltip } from "@calcom/ui/components/tooltip";

import DateOverrideInputDialog from "./DateOverrideInputDialog";

interface TravelSchedule {
  id: number;
  startDate: Date;
  endDate: Date | null;
  timeZone: string;
}

const getStartTimestamp = (item: { ranges: TimeRange[] }) => {
  const start = item.ranges[0]?.start;
  return start ? new Date(start).getTime() : 0;
};

const sortByDate = (a: { ranges: TimeRange[]; id: string }, b: { ranges: TimeRange[]; id: string }) => {
  const diff = getStartTimestamp(a) - getStartTimestamp(b);
  if (diff !== 0) return diff;
  return a.id.localeCompare(b.id);
};

// I would like this to be decoupled, but RHF really doesn't support this.
const DateOverrideList = ({
  workingHours,
  excludedDates = [],
  travelSchedules = [],
  userTimeFormat,
  hour12,
  replace,
  fields,
  weekStart = 0,
  handleAvailabilityUpdate = noop,
  isDryRun = false,
  disabled = false,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  replace: any;
  fields: { ranges: TimeRange[]; id: string }[];
  workingHours: WorkingHours[];
  excludedDates?: string[];
  userTimeFormat: number | null;
  hour12: boolean;
  travelSchedules?: TravelSchedule[];
  weekStart?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  handleAvailabilityUpdate?: VoidFunction;
  isDryRun?: boolean;
  disabled?: boolean;
}) => {
  const { t, i18n } = useLocale();
  const isPlatform = useIsPlatform();

  if (!fields.length) {
    return null;
  }

  const timeSpan = ({ start, end }: TimeRange) => {
    const startDate = new Date(start);
    const endDate = new Date(end);

    if (isPlatform) {
      return `${formatInTimeZone(startDate, "UTC", "h:mm a")} - ${formatInTimeZone(endDate, "UTC", "h:mm a")}`;
    }

    return `${new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "numeric", hour12 }).format(
      new Date(startDate.toISOString().slice(0, -1))
    )} - ${new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "numeric", hour12 }).format(
      new Date(endDate.toISOString().slice(0, -1))
    )}`;
  };

  const sortedFields = [...fields].sort(sortByDate);

  return (
    <ul className="border-subtle rounded border" data-testid="date-overrides-list">
      {sortedFields.map((item) => {
        const firstRange = item.ranges[0];
        if (!firstRange) return null;

        const startDate = new Date(firstRange.start);
        const endDate = new Date(firstRange.end);
        const isUnavailable = startDate.valueOf() === endDate.valueOf();

        const formattedDateLabel = isPlatform
          ? formatInTimeZone(startDate, "UTC", "EEE MMM dd")
          : new Intl.DateTimeFormat(i18n.language, {
              weekday: "long",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            }).format(startDate);

        const deleteLabelDate = isPlatform
          ? formatInTimeZone(startDate, "UTC", "h:mm a")
          : formattedDateLabel;

        return (
          <li key={item.id} className="border-subtle flex justify-between border-b px-5 py-4 last:border-b-0">
            <div>
              <h3 className="text-emphasis text-sm">{formattedDateLabel}</h3>
              {isUnavailable ? (
                <p className="text-subtle text-xs">{t("unavailable")}</p>
              ) : (
                item.ranges.map((range, i) => {
                  const matchedTravelSchedule = travelSchedules.find(
                    (travelSchedule) =>
                      !dayjs(firstRange.start).isBefore(travelSchedule.startDate) &&
                      (!dayjs(firstRange.end).isAfter(travelSchedule.endDate) || !travelSchedule.endDate)
                  );

                  return (
                    <p key={i} className="text-subtle text-xs">
                      {`${timeSpan(range)} ${matchedTravelSchedule?.timeZone.replace(/_/g, " ") || ""}`.trim()}
                    </p>
                  );
                })
              )}
            </div>
            <div className="flex flex-row-reverse gap-5 space-x-2 rtl:space-x-reverse">
              <DateOverrideInputDialog
                userTimeFormat={userTimeFormat}
                excludedDates={excludedDates}
                workingHours={workingHours}
                value={item.ranges.map((range) => ({
                  start: new Date(range.start),
                  end: new Date(range.end),
                }))}
                weekStart={weekStart}
                onChange={(ranges) => {
                  if (disabled || isDryRun) {
                    return;
                  }
                  // `update` has side-effects with sorting, so replace the filtered list instead.
                  replace([
                    ...fields.filter((currentItem) => currentItem.id !== item.id),
                    { ranges },
                  ]);
                  handleAvailabilityUpdate();
                }}
                Trigger={
                  <DialogTrigger asChild>
                    <Button
                      tooltip={t("edit")}
                      className="text-default h-5"
                      color="minimal"
                      variant="icon"
                      StartIcon="pencil"
                      disabled={disabled}
                    />
                  </DialogTrigger>
                }
              />
              <Tooltip content="Delete">
                <Button
                  className="text-default h-5"
                  data-testid="delete-button"
                  title={t("date_overrides_delete_on_date", {
                    date: deleteLabelDate,
                  })}
                  color="destructive"
                  variant="icon"
                  StartIcon="trash-2"
                  disabled={disabled}
                  onClick={() => {
                    if (disabled) {
                      return;
                    }
                    replace([...fields.filter((currentItem) => currentItem.id !== item.id)]);
                    if (!isDryRun) {
                      handleAvailabilityUpdate();
                    }
                  }}
                />
              </Tooltip>
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export default DateOverrideList;