import type { Locale } from "@/app/i18n";

const MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/* Mongolia has stayed on UTC+8 all year since 2017. A fixed offset keeps server
   and browser output identical, which Intl time zone data does not guarantee. */
const ULAANBAATAR_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Formats a date-only `YYYY-MM-DD` value without shifting it across time zones. */
export function formatCalendarDate(value: string, locale: Locale): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  // "5-р сарын" reads correctly for every month; a spelled ordinal suffix
  // (дугаар / дүгээр) depends on the number's vowel harmony.
  if (locale === "mn") return `${year} оны ${month}-р сарын ${day}`;
  return `${MONTHS_EN[month - 1]} ${day}, ${year}`;
}

/** The `YYYY-MM-DD` calendar day of an instant, in Ulaanbaatar time. */
export function ulaanbaatarDay(value: string | number | Date): string {
  const time = new Date(value).getTime() + ULAANBAATAR_OFFSET_MS;
  return new Date(time).toISOString().slice(0, 10);
}

/** Formats a timestamp, such as a Facebook post time, as its Ulaanbaatar day. */
export function formatTimestamp(value: string, locale: Locale): string {
  return formatCalendarDate(ulaanbaatarDay(normalizeTimestamp(value)), locale);
}

/**
 * Facebook returns offsets as `+0000`; the HTML `datetime` attribute and some
 * Date parsers need `+00:00`.
 */
export function normalizeTimestamp(value: string): string {
  return value.replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
}

/** Today's `YYYY-MM-DD` date in Ulaanbaatar. Call it only at request time. */
export function todayInUlaanbaatar(): string {
  return ulaanbaatarDay(Date.now());
}
