// Civil-date adapters only: booking payloads and slot keys remain Gregorian ISO.
const persianParts = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
  timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric",
});
const persianFull = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "UTC", year: "numeric", month: "long", day: "numeric", weekday: "long",
});
const persianMonth = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "UTC", year: "numeric", month: "long",
});
const gregorianMonth = new Intl.DateTimeFormat("fa-IR-u-ca-gregory", {
  timeZone: "UTC", year: "numeric", month: "long",
});
const number = new Intl.NumberFormat("fa-IR", { useGrouping: false });

export function isPersianLocale(locale?: string): boolean {
  return (locale ?? "").toLowerCase().split("-")[0] === "fa";
}

function civilDate(iso: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new RangeError("Expected Gregorian YYYY-MM-DD");
  const date = new Date(iso + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new RangeError("Invalid Gregorian civil date");
  }
  return date;
}

export function getPersianDateParts(iso: string) {
  const parts = persianParts.formatToParts(civilDate(iso));
  const read = (type: "year" | "month" | "day") => Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

export function formatPersianDate(iso: string): string {
  return persianFull.format(civilDate(iso));
}

export function formatPersianDay(iso: string): string {
  return number.format(getPersianDateParts(iso).day);
}

export function formatGregorianMonthForPersian(iso: string): string {
  return gregorianMonth.format(civilDate(iso));
}

export function formatPersianMonthSpan(first: string, last: string): string {
  const a = persianMonth.format(civilDate(first));
  const b = persianMonth.format(civilDate(last));
  return a === b ? a : a + " – " + b;
}
