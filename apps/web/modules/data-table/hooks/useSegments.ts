import { recalculateDateRange } from "@calcom/features/data-table/lib/dateRange";
import { SYSTEM_SEGMENT_PREFIX, type UseSegments } from "@calcom/features/data-table/lib/types";
import { isDateRangeFilterValue } from "@calcom/features/data-table/lib/utils";
import { trpc } from "@calcom/trpc/react";
import { useMemo } from "react";

export const useSegments: UseSegments = ({ tableIdentifier, providedSegments, systemSegments }) => {
  // AIM: saved filters ("segments") re-enabled. Cal.diy stubbed these calls out when it removed
  // EE code, so "Save" on the Bookings filters did nothing (cal sandbox findings, Hector #2 and
  // Linda's saved advisor list). Restored from upstream cal.com; personal (USER) segments only,
  // since this instance has no teams.
  const { data: rawSegments, isSuccess } = trpc.viewer.filterSegments.list.useQuery(
    { tableIdentifier },
    { enabled: !providedSegments }
  );
  const { mutate: setPreference } = trpc.viewer.filterSegments.setPreference.useMutation();

  const preferredSegmentId = useMemo(() => rawSegments?.preferredSegmentId || null, [rawSegments]);

  const segments = useMemo(() => {
    const userSegments = providedSegments || rawSegments?.segments || [];

    const processedSystemSegments = (systemSegments || []).map((segment) => ({
      perPage: 10,
      tableIdentifier,
      ...segment,
      id: `${SYSTEM_SEGMENT_PREFIX}${segment.id}`,
      type: "system" as const,
      activeFilters: segment.activeFilters.map((filter) => {
        if (isDateRangeFilterValue(filter.v)) {
          return {
            ...filter,
            v: recalculateDateRange(filter.v),
          };
        }
        return filter;
      }),
    }));

    const processedUserSegments = userSegments.map((segment) => ({
      ...segment,
      type: "user" as const,
      activeFilters: segment.activeFilters.map((filter) => {
        if (isDateRangeFilterValue(filter.v)) {
          return {
            ...filter,
            v: recalculateDateRange(filter.v),
          };
        }
        return filter;
      }),
    }));

    return [...processedSystemSegments, ...processedUserSegments];
  }, [rawSegments, providedSegments, systemSegments, tableIdentifier]);

  return {
    segments,
    preferredSegmentId,
    isSuccess: Boolean(providedSegments) || isSuccess,
    setPreference,
    isSegmentEnabled: true,
  };
};
