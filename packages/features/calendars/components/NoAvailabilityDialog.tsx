import { useState } from "react";

import type { Dayjs } from "@calcom/dayjs";
import dayjs from "@calcom/dayjs";
import { getFutureRangeStartDate } from "@calcom/features/calendars/lib/getFutureRangeStartDate";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import { calculatePeriodLimits, isTimeViolatingFutureLimit } from "@calcom/lib/isOutOfBounds";
import type { PeriodData } from "@calcom/types/Event";
import { Button } from "@calcom/ui/components/button";
import { Dialog, DialogContent, DialogFooter, DialogClose } from "@calcom/ui/components/dialog";

// Determines if the next month will pass the booking limits for 'ROLLING' and 'RANGE' period types
const useNoFutureAvailability = (
  browsingDate: Dayjs,
  periodData: PeriodData,
  hasFutureRangeStart: boolean
) => {
  if (hasFutureRangeStart) {
    return false;
  }

  const { periodDays, periodType, periodCountCalendarDays, periodEndDate, periodStartDate } = periodData;
  const periodLimits = calculatePeriodLimits({
    periodType,
    periodDays,
    periodCountCalendarDays,
    periodStartDate,
    periodEndDate,
    allDatesWithBookabilityStatusInBookerTz: null, // Temporary workaround
    _skipRollingWindowCheck: true,
    eventUtcOffset: 0,
    bookerUtcOffset: 0,
  });
  // Check if limit is before start of next month
  const isOutOfBoundsByPeriod = isTimeViolatingFutureLimit({
    time: browsingDate.add(1, "month").startOf("month").toDate(),
    periodLimits,
  });
  return isOutOfBoundsByPeriod;
};

// Creates message to use in dialog explaining lack of availability based on period type
const useDescription = (noFutureAvailability: boolean, p: PeriodData, futureRangeStartDate: Dayjs | null) => {
  const { t } = useLocale();

  if (futureRangeStartDate) {
    return t("no_availability_range_starts", { date: futureRangeStartDate.format("MMMM D YYYY") });
  }

  if (!noFutureAvailability) return "";

  if (p.periodType === "ROLLING") {
    const daysDescription = p.periodCountCalendarDays ? t("calendar_days") : t("business_days");
    return t("no_availability_rolling", { days: `${p.periodDays} ${daysDescription}` });
  }

  if (p.periodType === "RANGE") {
    return t("no_availability_range", { date: dayjs(p.periodEndDate).format("MMMM D YYYY") });
  }

  return "";
};

// This component is used to show a dialog when there is no availability in the selected month.
const NoAvailabilityDialog = ({
  month,
  nextMonthButton,
  onJumpToMonth,
  browsingDate,
  periodData,
}: {
  month: string | null;
  nextMonthButton: () => void;
  onJumpToMonth?: (date: Dayjs) => void;
  browsingDate: Dayjs;
  periodData: PeriodData;
}) => {
  const { i18n, t } = useLocale();
  const [isOpenDialog, setIsOpenDialog] = useState(true);
  const futureRangeStartDate = getFutureRangeStartDate(browsingDate, periodData);
  const noFutureAvailability = useNoFutureAvailability(
    browsingDate,
    periodData,
    Boolean(futureRangeStartDate)
  );
  const description = useDescription(noFutureAvailability, periodData, futureRangeStartDate);

  const canJumpToFutureRangeStart = Boolean(futureRangeStartDate && onJumpToMonth);
  const targetMonthLabel = futureRangeStartDate
    ? new Intl.DateTimeFormat(i18n?.language || "en", { month: "long", year: "numeric" }).format(
        new Date(futureRangeStartDate.year(), futureRangeStartDate.month())
      )
    : null;

  const handleActionClick = () => {
    if (futureRangeStartDate && onJumpToMonth) {
      onJumpToMonth(futureRangeStartDate.startOf("month"));
      return;
    }
    nextMonthButton();
  };

  const closeDialog = () => {
    setIsOpenDialog(false);
  };
  return (
    <Dialog
      open={isOpenDialog}
      onOpenChange={(open) => {
        setIsOpenDialog(open);
      }}>
      <DialogContent
        title={t("no_availability_in_month", { month: month })}
        type="creation"
        description={description}
        preventCloseOnOutsideClick={false}>
        <DialogFooter>
          <DialogClose
            color={noFutureAvailability ? "primary" : "secondary"}
            onClick={closeDialog}
            data-testid="close_dialog_button">
            {t("close")}
          </DialogClose>
          {!noFutureAvailability && (
            <Button
              color="primary"
              onClick={handleActionClick}
              data-testid="view_next_month"
              EndIcon="arrow-right">
              {canJumpToFutureRangeStart
                ? t("jump_to_month", { month: targetMonthLabel })
                : t("view_next_month")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default NoAvailabilityDialog;
