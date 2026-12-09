export const SESSION_COOKIE = "jariyah.sid";
export const ID_TOKEN_COOKIE = "jariyah.idt";
export const OAUTH_COOKIE = "jariyah.oauth";
export const LOCALE_COOKIE = "jariyah.locale";
export const GUEST_COOKIE_PREFIX = "jariyah.r.";
export const GUEST_ACCOUNT_COOKIE = "jariyah.gid";

export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const OAUTH_TTL_SECONDS = 10 * 60;
export const GUEST_TTL_SECONDS = 180 * 24 * 60 * 60;

export const LOCALES = ["id", "en", "ms", "ar", "ur"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const RTL_LOCALES: readonly Locale[] = ["ar", "ur"];

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && (LOCALES as readonly string[]).includes(value);

/**
 * The tag handed to Intl and next-intl. Arabic pins Western digits: engines
 * disagree on the default, and the server and browser must print the same text.
 */
export const intlTag = (locale: Locale): string => (locale === "ar" ? "ar-u-nu-latn" : locale);

/** The app locale behind an Intl tag. */
export const localeOf = (tag: string): Locale => {
  const base = tag.split("-")[0];
  return isLocale(base) ? base : DEFAULT_LOCALE;
};

export const dirOf = (locale: Locale): "ltr" | "rtl" =>
  RTL_LOCALES.includes(locale) ? "rtl" : "ltr";

/** Mushaf 1 is the QCF V2 Madani mushaf (604 pages, 15 lines). */
export const MUSHAF_ID = 1;
export const MUSHAF_PAGES = 604;
export const QF_FILES_BASE = "https://verses.quran.foundation";
export const pageFontUrl = (page: number): string =>
  `${QF_FILES_BASE}/fonts/quran/hafs/v2/woff2/p${page}.woff2`;
export const audioFileUrl = (path: string): string =>
  /^https?:\/\//.test(path)
    ? path
    : `${QF_FILES_BASE}/${path.replace(/^\/+/, "")}`;

/** Quranic duas shown on the dua screen, fetched from the Content API. */
export const DUA_VERSE_KEYS = ["59:10", "14:41", "17:24", "71:28"] as const;
/**
 * Pre-live holds only Surahs 1 and 2, so the duas above do not exist there.
 * These Quranic duas from Al-Baqarah stand in during development only.
 */
export const PRELIVE_DUA_VERSE_KEYS = ["2:201", "2:286"] as const;

/**
 * Verses shown during a Ramadan khatam, fetched from the Content API like
 * every other verse: the verses of the month and of calling on Allah, and
 * Surah Al-Qadr in the last ten nights. Only their numbers live here.
 */
export const RAMADAN_VERSE_KEYS = ["2:185", "2:186"] as const;
export const LAST_TEN_VERSE_KEYS = ["97:1", "97:2", "97:3", "97:4", "97:5"] as const;

/** A reader's page reports in every minute; after this long without a report they are no longer "reading now". */
export const READING_NOW_SECONDS = 150;

export const CLAIM_HOUR_CHOICES = [24, 72, 168] as const;
export const DEFAULT_CLAIM_HOURS = 72;
export const MAX_NAME_LENGTH = 80;
export const MAX_REMEMBRANCE_LENGTH = 160;
export const MAX_NOTE_LENGTH = 600;
