import type { Locale } from "@/lib/constants";

// Dates are shown in both calendars. Hijri dates use the Umm al-Qura calendar
// and can differ by a day from a local moon sighting.

const INTL_LOCALE: Record<Locale, string> = {
  ar: "ar-u-nu-latn",
  en: "en-GB",
  id: "id-ID",
  ms: "ms-MY",
  ur: "ur-PK",
};

const toDate = (value: string | Date): Date =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);

export const formatGregorian = (value: string | Date, locale: Locale): string =>
  new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    calendar: "gregory",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(toDate(value));

export const formatHijri = (value: string | Date, locale: Locale): string =>
  new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    calendar: "islamic-umalqura",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(toDate(value));

/** A calendar day in short form, with its weekday: "Thu 18 Feb". */
export const formatDay = (value: string | Date, locale: Locale): string =>
  new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    calendar: "gregory",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    weekday: "short",
  }).format(toDate(value));

/** A moment in the given time zone; without one, in the runtime's own. */
export const formatDateTime = (value: string | Date, locale: Locale, timeZone?: string): string =>
  new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZone,
  }).format(new Date(value));

export const formatNumber = (value: number, locale: Locale): string =>
  new Intl.NumberFormat(INTL_LOCALE[locale]).format(value);
