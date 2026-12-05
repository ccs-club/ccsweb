import { cookies } from "next/headers";
import type { Locale } from "./i18n";
import { LOCALE_COOKIE } from "./locale-cookie";
import { localeFromSearchParams } from "./page-metadata";

/**
 * The language to render on the server: `?lang=` when the URL has one,
 * otherwise the visitor's last choice, so returning Mongolian readers do not
 * get an English first paint.
 */
export async function requestLocale(
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<Locale> {
  const params = await searchParams;
  if (params.lang !== undefined) return localeFromSearchParams(params);
  const stored = (await cookies()).get(LOCALE_COOKIE)?.value;
  return stored === "mn" ? "mn" : "en";
}
