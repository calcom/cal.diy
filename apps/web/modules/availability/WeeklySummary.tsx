"use client";

import { useLocale } from "@calcom/lib/hooks/useLocale";
import { useMemo } from "react";

import { buildWeeklySummary } from "./weekly-summary";

type WeeklySummaryProps = {
  availability: {
    days: number[];
    startTime: Date;
    endTime: Date;
    date?: Date | null;
  }[];
  hour12?: boolean;
};

// Compact read-only version of the mockup's day rows. The editor stays on /availability/{id};
// this only summarises what the list query already returns, so no extra request is made.
export function WeeklySummary({ availability, hour12 }: WeeklySummaryProps) {
  const { t, i18n } = useLocale();
  const rows = useMemo(
    () => buildWeeklySummary(availability, { locale: i18n.language, hour12 }),
    [availability, i18n.language, hour12]
  );

  return (
    <ul className="mt-2 space-y-1.5" data-testid="weekly-summary">
      {rows.map((row) => {
        const isOn = row.ranges.length > 0;
        return (
          <li key={row.day} className="flex items-start gap-3">
            <span
              className={
                isOn ? "text-emphasis w-24 shrink-0 text-sm font-medium" : "text-subtle w-24 shrink-0 text-sm"
              }>
              {row.dayName}
            </span>
            {isOn ? (
              <span className="flex flex-wrap gap-1.5">
                {row.ranges.map((range) => (
                  <span
                    key={range}
                    className="border-subtle bg-cal-muted text-default rounded-[10px] border px-2.5 py-1 text-xs">
                    {range}
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-muted text-xs leading-6">{t("unavailable")}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
