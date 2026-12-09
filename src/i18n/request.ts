import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { DEFAULT_LOCALE, LOCALES, LOCALE_COOKIE, intlTag, isLocale, type Locale } from "@/lib/constants";
import { memorialLocale } from "@/i18n/memorial-locale";

interface Messages {
  [key: string]: Messages | string;
}

const merge = (base: Messages, over: Messages): Messages => {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const existing = out[key];
    out[key] =
      typeof value === "object" && typeof existing === "object" ? merge(existing, value) : value;
  }

  return out;
};

const fromAcceptLanguage = (value: string | null): Locale | null => {
  for (const part of (value ?? "").split(",")) {
    const tag = part.split(";")[0]?.trim().toLowerCase().split("-")[0];
    if (isLocale(tag)) {
      return tag;
    }
  }

  return null;
};

/**
 * The reader's own choice wins; a memorial page then falls back to the
 * language its family chose, and everything else to the browser's.
 */
export default getRequestConfig(async () => {
  const chosen = cookies().get(LOCALE_COOKIE)?.value;
  const headerList = headers();
  const slug = /^\/m\/([a-z0-9]{6,24})(?:\/|$)/.exec(headerList.get("x-jariyah-path") ?? "")?.[1];

  const locale: Locale =
    (isLocale(chosen) ? chosen : null) ??
    (slug ? await memorialLocale(slug) : null) ??
    fromAcceptLanguage(headerList.get("accept-language")) ??
    DEFAULT_LOCALE;

  const safeLocale = LOCALES.includes(locale) ? locale : DEFAULT_LOCALE;
  const english = (await import("../messages/en.json")).default as Messages;
  const own =
    safeLocale === "en"
      ? english
      : ((await import(`../messages/${safeLocale}.json`)).default as Messages);

  return {
    locale: intlTag(safeLocale),
    // English fills any string a translation has not caught up with yet.
    messages: safeLocale === "en" ? english : merge(english, own),
    timeZone: "UTC",
  };
});
