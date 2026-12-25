import type { ITimezoneOption } from "react-timezone-select";

import dayjs from "@calcom/dayjs";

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

// react-timezone-select builds option values through spacetime, which title-cases zone names
// (e.g. "UTC" -> "Utc"). These would be stored as the user's timezone and never match the
// canonical IANA id passed back in as `value`, so we translate in both directions.
const SELECT_VALUE_TO_IANA: Record<string, string> = {
  "America/Port_Of_Spain": "America/Port_of_Spain",
  "Africa/Porto-novo": "Africa/Porto-Novo",
  "Africa/Dar_Es_Salaam": "Africa/Dar_es_Salaam",
  Utc: "UTC",
};

const IANA_TO_SELECT_VALUE: Record<string, string> = Object.fromEntries(
  Object.entries(SELECT_VALUE_TO_IANA).map(([selectValue, iana]) => [iana, selectValue])
);

export const toIanaTimezone = (selectValue: string): string =>
  SELECT_VALUE_TO_IANA[selectValue] ?? selectValue;

export const toTimezoneSelectValue = (timezone: string): string => IANA_TO_SELECT_VALUE[timezone] ?? timezone;

const formatOffset = (offset: string) =>
  offset.replace(/^([-+])(0)(\d):00$/, (_, sign, _zero, hour) => `${sign}${hour}:00`);

export const handleOptionLabel = (option: ITimezoneOption, timezones: Timezones) => {
  const offsetUnit = option.label.split(/[-+]/)[0].substring(1);
  const cityName = option.label.split(") ")[1];

  const timezoneValue = ` ${offsetUnit} ${formatOffset(dayjs.tz(undefined, option.value).format("Z"))}`;
  return timezones.length > 0
    ? `${cityName}${timezoneValue}`
    : `${toIanaTimezone(option.value).replace(/_/g, " ")}${timezoneValue}`;
};
