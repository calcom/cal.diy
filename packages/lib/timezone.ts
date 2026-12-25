import dayjs from "@calcom/dayjs";
import type { ITimezoneOption } from "react-timezone-select";
import isProblematicTimezone from "./isProblematicTimezone";

export type Timezones = { label: string; timezone: string }[];

const searchTextFilter = (tzOption: Timezones[number], searchText: string) => {
  return searchText && tzOption.label.toLowerCase().includes(searchText.toLowerCase());
};

export const filterBySearchText = (searchText: string, timezones: Timezones) => {
  return timezones.filter((tzOption) => searchTextFilter(tzOption, searchText));
};

export const addTimezonesToDropdown = (timezones: Timezones) => {
  return Object.fromEntries(
    timezones
      .filter(({ timezone }) => {
        return timezone !== null && !isProblematicTimezone(timezone);
      })
      .map(({ label, timezone }) => [timezone, label])
  );
};

export const getTimezoneMatchRank = (cityLabel: string, timezone: string, searchText: string): number => {
  const query = searchText.trim().toLowerCase();
  if (!query) return 0;

  const normalizedLabel = cityLabel.trim().toLowerCase();
  if (normalizedLabel === query) return 0;
  if (normalizedLabel.startsWith(query)) return 1;

  const ianaCity = (timezone.split("/").pop() ?? timezone).replace(/_/g, " ").toLowerCase();
  if (ianaCity === query) return 2;
  if (ianaCity.startsWith(query)) return 3;

  if (normalizedLabel.includes(query)) return 4;
  if (timezone.toLowerCase().includes(query)) return 5;

  return 6;
};

const formatGmtOffsetLabel = (utcOffsetMinutes: number): string => {
  const sign = utcOffsetMinutes < 0 ? "-" : "+";
  const absMinutes = Math.abs(utcOffsetMinutes);
  const hours = Math.floor(absMinutes / 60);
  const minutes = String(absMinutes % 60).padStart(2, "0");
  return `GMT${sign}${hours}:${minutes}`;
};

export const buildRankedTimezoneOptions = (
  timezones: Record<string, string>,
  searchText: string
): ITimezoneOption[] => {
  return Object.entries(timezones)
    .map(([timezone, cityLabel]) => {
      const utcOffsetMinutes = dayjs.tz(undefined, timezone).utcOffset();
      const offset = utcOffsetMinutes / 60;
      const gmtLabel = formatGmtOffsetLabel(utcOffsetMinutes);
      return {
        rank: getTimezoneMatchRank(cityLabel, timezone, searchText),
        option: {
          value: timezone,
          label: `(${gmtLabel}) ${cityLabel}`,
          offset,
        } satisfies ITimezoneOption,
      };
    })
    .sort((a, b) => {
      const rankDiff = a.rank - b.rank;
      if (rankDiff !== 0) return rankDiff;
      return (a.option.offset ?? 0) - (b.option.offset ?? 0);
    })
    .map(({ option }) => option);
};

const formatOffset = (offset: string) =>
  offset.replace(/^([-+])(0)(\d):00$/, (_, sign, _zero, hour) => `${sign}${hour}:00`);

export const handleOptionLabel = (option: ITimezoneOption, timezones: Timezones) => {
  const offsetUnit = option.label.split(/[-+]/)[0].substring(1);
  const cityName = option.label.split(") ")[1];

  const timezoneValue = ` ${offsetUnit} ${formatOffset(dayjs.tz(undefined, option.value).format("Z"))}`;
  return timezones.length > 0
    ? `${cityName}${timezoneValue}`
    : `${option.value.replace(/_/g, " ")}${timezoneValue}`;
};
