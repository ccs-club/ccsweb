export const LOCALE_COOKIE = "ccs-locale";

export function writeLocaleCookie(locale: "en" | "mn"): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}
