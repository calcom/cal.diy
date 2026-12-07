"use client";

import { useCompatSearchParams } from "@calcom/embed-core/src/useCompatSearchParams";
import { useLocale } from "@calcom/lib/hooks/useLocale";
import { Select, ToggleGroup } from "@calcom/ui/components/form";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";

export enum OutOfOfficeTab {
  MINE = "mine",
  HOLIDAYS = "holidays",
}

/**
 * AIM: the Holidays tab is hidden. It needs a Google API key to load the holiday list (it only
 * showed an error), and the team decided on 2026-12-07 that advisors block days off in their
 * connected calendar instead. With one tab left, the toggle is not rendered at all.
 */
export const AIM_HOLIDAYS_ENABLED = false;

export const OutOfOfficeToggleGroup = () => {
  const { t } = useLocale();
  const searchParams = useCompatSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams ?? undefined);
      params.set(name, value);

      return params.toString();
    },
    [searchParams]
  );

  const selectedTab = searchParams?.get("type") ?? OutOfOfficeTab.MINE;

  const tabOptions = useMemo(
    () => [
      { value: OutOfOfficeTab.MINE, label: t("my_ooo") },
      ...(AIM_HOLIDAYS_ENABLED ? [{ value: OutOfOfficeTab.HOLIDAYS, label: t("holidays") }] : []),
    ],
    [t]
  );

  const handleTabChange = useCallback(
    (value: string | null) => {
      if (!value) return;
      const newQuery = createQueryString("type", value);
      router.push(`${pathname}?${newQuery}`);
    },
    [createQueryString, pathname, router]
  );

  const selectedOption = useMemo(
    () => tabOptions.find((opt) => opt.value === selectedTab) ?? tabOptions[0],
    [selectedTab, tabOptions]
  );

  // AIM: a single option is not a choice; render nothing (see AIM_HOLIDAYS_ENABLED).
  if (tabOptions.length < 2) return null;

  return (
    <>
      {/* Mobile: Select dropdown */}
      <div className="md:hidden">
        <Select
          className="w-[120px]"
          value={selectedOption}
          onChange={(option) => handleTabChange(option?.value ?? null)}
          options={tabOptions}
        />
      </div>
      {/* Desktop: Toggle group */}
      <ToggleGroup
        className="hidden md:flex"
        defaultValue={selectedTab}
        onValueChange={handleTabChange}
        options={tabOptions}
      />
    </>
  );
};
