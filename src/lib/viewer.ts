import "server-only";

import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";

import { LOCALE_COOKIE, isLocale, localeOf } from "@/lib/constants";
import type { Memorial } from "@/lib/db/schema";
import { defaultTranslationId, getChapterNames } from "@/lib/qf/content";
import type { ChapterName } from "@/lib/qf/types";

/**
 * The translation a visitor reads: the family's choice, unless the visitor has
 * picked a different language for themselves.
 */
export const viewerTranslationId = async (memorial: Memorial): Promise<number | null> => {
  const chosen = cookies().get(LOCALE_COOKIE)?.value;
  if (isLocale(chosen) && chosen !== memorial.locale) {
    return defaultTranslationId(chosen);
  }

  return memorial.translationId || null;
};

/** Surah names in the visitor's language. Empty when the API cannot serve them. */
export const chapterNamesForViewer = async (): Promise<Record<number, ChapterName>> => {
  const locale = localeOf(await getLocale());
  try {
    return await getChapterNames(locale);
  } catch {
    return {};
  }
};
