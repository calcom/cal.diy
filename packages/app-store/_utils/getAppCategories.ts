import { WEBAPP_URL } from "@calcom/lib/constants";
import type { AppCategories } from "@calcom/prisma/enums";
import type { IconName } from "@calcom/ui/components/icon";

function getHref(baseURL: string, category: string, useQueryParam: boolean) {
  const baseUrlParsed = new URL(baseURL, WEBAPP_URL);
  baseUrlParsed.searchParams.set("category", category);
  return useQueryParam ? `${baseUrlParsed.toString()}` : `${baseURL}/${category}`;
}

type AppCategoryEntry = {
  name: AppCategories;
  href: string;
  icon: IconName;
  "data-testid": string;
};

/**
 * AIM: advisors only get the 5 allowlisted apps (scripts/seed-app-store.ts AIM_ENABLED_APP_SLUGS:
 * Apple Calendar, Google Calendar, Google Meet, Outlook ICS, Zoom), which live in these two
 * categories. The other tabs (CRM, Analytics, Payment...) were empty pages whose "Connect ...
 * apps" button led nowhere (Cynthia, sandbox Dec 7), so they are not offered.
 */
const AIM_APP_CATEGORIES: ReadonlySet<AppCategories> = new Set<AppCategories>(["calendar", "conferencing"]);

const getAppCategories = (baseURL: string, useQueryParam: boolean): AppCategoryEntry[] =>
  getAllAppCategories(baseURL, useQueryParam).filter((c) => AIM_APP_CATEGORIES.has(c.name));

const getAllAppCategories = (baseURL: string, useQueryParam: boolean): AppCategoryEntry[] => {
  // Manually sorted alphabetically, but leaving "Other" at the end
  // TODO: Refactor and type with Record<AppCategories, AppCategoryEntry> to enforce consistency
  return [
    {
      name: "analytics",
      href: getHref(baseURL, "analytics", useQueryParam),
      icon: "chart-bar",
      "data-testid": "analytics",
    },
    {
      name: "automation",
      href: getHref(baseURL, "automation", useQueryParam),
      icon: "share-2",
      "data-testid": "automation",
    },
    {
      name: "calendar",
      href: getHref(baseURL, "calendar", useQueryParam),
      icon: "calendar",
      "data-testid": "calendar",
    },
    {
      name: "conferencing",
      href: getHref(baseURL, "conferencing", useQueryParam),
      icon: "video",
      "data-testid": "conferencing",
    },
    {
      name: "crm",
      href: getHref(baseURL, "crm", useQueryParam),
      icon: "contact",
      "data-testid": "crm",
    },
    {
      name: "messaging",
      href: getHref(baseURL, "messaging", useQueryParam),
      icon: "mail",
      "data-testid": "messaging",
    },
    {
      name: "payment",
      href: getHref(baseURL, "payment", useQueryParam),
      icon: "credit-card",
      "data-testid": "payment",
    },
    {
      name: "other",
      href: getHref(baseURL, "other", useQueryParam),
      icon: "grid-3x3",
      "data-testid": "other",
    },
  ];
};

export default getAppCategories;
