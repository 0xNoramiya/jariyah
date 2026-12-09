import "server-only";

import {
  DUA_VERSE_KEYS,
  LAST_TEN_VERSE_KEYS,
  MUSHAF_ID,
  PRELIVE_DUA_VERSE_KEYS,
  RAMADAN_VERSE_KEYS,
  audioFileUrl,
  type Locale,
} from "@/lib/constants";
import {
  JUZ_RANGES,
  chapterOf,
  partCount,
  type PartRange,
  type PartUnit,
} from "@/lib/qf/structure";
import type {
  ChapterName,
  DuaVerse,
  MushafLine,
  PageData,
  PartPages,
  TafsirNote,
  TranslationChoice,
} from "@/lib/qf/types";
import { getContentClient } from "@/lib/sdk";

/**
 * The only door to Quran Foundation content. Everything is fetched through the
 * official SDK with a server-held app token and kept in a short-lived
 * in-process cache; nothing is copied into the database.
 */

type Raw = Record<string, unknown>;
type RawOp = (request?: unknown) => Promise<unknown>;

const HOUR = 60 * 60 * 1000;
const CACHE_LIMIT = 1500;

const globalForCache = globalThis as unknown as {
  jariyahQfCache?: Map<string, { expiresAt: number; value: Promise<unknown> }>;
};
const cache = (globalForCache.jariyahQfCache ??= new Map());

const cached = <T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> => {
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.value as Promise<T>;
  }

  const value = load().catch((error) => {
    cache.delete(key);
    throw error;
  });

  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }

  cache.set(key, { expiresAt: Date.now() + ttl, value });
  return value;
};

const rawOp = (name: string): RawOp => {
  const op = getContentClient().raw.content.v4[name];
  if (typeof op !== "function") {
    throw new Error(`Content operation ${name} is not available in the SDK.`);
  }

  return op as RawOp;
};

const isNotFound = (error: unknown): boolean =>
  /\b404\b|not found/i.test((error as Error)?.message ?? "");

const stripHtml = (value: string): string =>
  value
    .replace(/<sup[^>]*>.*?<\/sup>/gi, "")
    .replace(/<\/(p|h[1-6]|div|li)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();

// ---- Structure: juz, hizb, chapters ----

interface JuzListResult {
  /** False when the environment does not serve all 30 juz (pre-live). */
  complete: boolean;
  ranges: PartRange[];
}

const mappingToRange = (mapping: Record<string, string>): [string, string] | null => {
  const chapters = Object.keys(mapping)
    .map((key) => Number.parseInt(key, 10))
    .filter(Number.isInteger)
    .sort((a, b) => a - b);
  const first = chapters[0];
  const last = chapters[chapters.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }

  const from = mapping[String(first)]?.split("-")[0];
  const to = mapping[String(last)]?.split("-").pop();
  return from && to ? [`${first}:${from}`, `${last}:${to}`] : null;
};

export const getJuzRanges = (): Promise<JuzListResult> =>
  cached("juzs", 24 * HOUR, async () => {
    const fallback = JUZ_RANGES.map(([verseFrom, verseTo], index) => ({
      partNo: index + 1,
      verseFrom,
      verseTo,
    }));

    const list = await getContentClient().content.v4.juzs.list();
    const byNumber = new Map<number, [string, string]>();
    for (const juz of list) {
      const range = mappingToRange(juz.verseMapping as Record<string, string>);
      if (range) {
        byNumber.set(juz.juzNumber, range);
      }
    }

    // The API lists a juz as soon as any of its surahs exist, so a partial
    // juz (pre-live) must agree with the known boundary to count as served.
    const served = fallback.filter((item) => {
      const range = byNumber.get(item.partNo);
      return range && range[0] === item.verseFrom && range[1] === item.verseTo;
    });

    if (served.length === 30) {
      return { complete: true, ranges: served };
    }

    return { complete: false, ranges: fallback };
  });

interface PagedVerses {
  first: Raw | null;
  last: Raw | null;
}

const firstAndLastVerse = async (
  op: string,
  pathKey: string,
  id: number,
): Promise<PagedVerses | null> => {
  try {
    const head = (await rawOp(op)({
      path: { [pathKey]: id },
      query: { page: 1, per_page: 1, words: false },
    })) as { pagination?: { totalPages?: number }; verses?: Raw[] };

    const total = head.pagination?.totalPages ?? 1;
    const first = head.verses?.[0] ?? null;
    if (!first) {
      return null;
    }

    if (total <= 1) {
      return { first, last: first };
    }

    const tail = (await rawOp(op)({
      path: { [pathKey]: id },
      query: { page: total, per_page: 1, words: false },
    })) as { verses?: Raw[] };

    return { first, last: tail.verses?.[0] ?? null };
  } catch (error) {
    if (isNotFound(error)) {
      return null;
    }

    throw error;
  }
};

/** Verse ranges for all 60 hizb, read from the Content API. Null when incomplete. */
export const getHizbRanges = (): Promise<PartRange[] | null> =>
  cached("hizbs", 24 * HOUR, async () => {
    const { complete } = await getJuzRanges();
    if (!complete) {
      return null;
    }

    const ranges: PartRange[] = [];
    for (let start = 1; start <= 60; start += 10) {
      const batch = await Promise.all(
        Array.from({ length: 10 }, (_, offset) =>
          firstAndLastVerse("versesByHizbNumber", "hizb_number", start + offset),
        ),
      );

      for (const [offset, item] of batch.entries()) {
        const from = item?.first?.verseKey;
        const to = item?.last?.verseKey;
        if (typeof from !== "string" || typeof to !== "string") {
          return null;
        }

        ranges.push({ partNo: start + offset, verseFrom: from, verseTo: to });
      }
    }

    return ranges;
  });

export const getPartRanges = async (unit: PartUnit): Promise<PartRange[] | null> => {
  if (unit === "hizb") {
    return getHizbRanges();
  }

  return (await getJuzRanges()).ranges;
};

/** Mushaf pages a part spans. `available` is false when the environment lacks it. */
export const getPartPages = (unit: PartUnit, partNo: number): Promise<PartPages> =>
  cached(`pages:${unit}:${partNo}`, 24 * HOUR, async () => {
    if (partNo < 1 || partNo > partCount(unit)) {
      return { available: false, pageFrom: 0, pageTo: 0 };
    }

    const found =
      unit === "hizb"
        ? await firstAndLastVerse("versesByHizbNumber", "hizb_number", partNo)
        : await firstAndLastVerse("versesByJuzNumber", "juz_number", partNo);

    const pageFrom = Number(found?.first?.pageNumber);
    const pageTo = Number(found?.last?.pageNumber);
    if (!found || !Number.isInteger(pageFrom) || !Number.isInteger(pageTo)) {
      return { available: false, pageFrom: 0, pageTo: 0 };
    }

    if (unit === "juz") {
      // A juz the environment only partly serves is not readable to the end.
      const expected = JUZ_RANGES[partNo - 1];
      if (expected && found.last?.verseKey !== expected[1]) {
        return { available: false, pageFrom: 0, pageTo: 0 };
      }
    }

    return { available: true, pageFrom, pageTo };
  });

export const getChapterNames = (language: string): Promise<Record<number, ChapterName>> =>
  cached(`chapters:${language}`, 24 * HOUR, async () => {
    const list = await getContentClient().content.v4.chapters.list({
      language,
    } as never);
    const names: Record<number, ChapterName> = {};
    for (const chapter of list as unknown as Raw[]) {
      const id = Number(chapter.id);
      names[id] = {
        arabic: String(chapter.nameArabic ?? ""),
        id,
        simple: String(chapter.nameSimple ?? ""),
        translated: String(
          (chapter.translatedName as Raw | undefined)?.name ?? "",
        ),
      };
    }

    return names;
  });

// ---- Resources: translations and reciters ----

const TRANSLATION_PREFERENCE: Record<Locale, number[]> = {
  ar: [],
  en: [20, 85, 131],
  id: [33],
  ms: [39],
  ur: [234, 97, 54],
};

const TRANSLATION_LANGUAGE: Record<Locale, string> = {
  ar: "arabic",
  en: "english",
  id: "indonesian",
  ms: "malay",
  ur: "urdu",
};

/** Ayah-by-ayah recitations, in order of preference (Mishari al-Afasy first). */
const RECITATION_PREFERENCE = [7, 6, 2];

export const getTranslations = (): Promise<TranslationChoice[]> =>
  cached("translations", 24 * HOUR, async () => {
    const list = await getContentClient().content.v4.resources.translations.list();
    return (list as unknown as Raw[])
      .map((item) => ({
        id: Number(item.id),
        language: String(item.languageName ?? "").toLowerCase(),
        name: String(item.name ?? ""),
      }))
      .filter((item) => Number.isInteger(item.id) && item.name)
      // Transliterations are listed as translations; they are not one.
      .filter((item) => !/transliteration/i.test(item.name));
  });

/** The default translation for a language, checked against what the API serves. */
export const defaultTranslationId = async (locale: Locale): Promise<number | null> => {
  const available = await getTranslations();
  const ids = new Set(available.map((item) => item.id));

  for (const id of TRANSLATION_PREFERENCE[locale]) {
    if (ids.has(id)) {
      return id;
    }
  }

  if (locale === "ar") {
    return null;
  }

  const sameLanguage = available.find(
    (item) => item.language === TRANSLATION_LANGUAGE[locale],
  );
  if (sameLanguage) {
    return sameLanguage.id;
  }

  return locale === "en" ? null : defaultTranslationId("en");
};

export const isKnownTranslation = async (id: number): Promise<boolean> =>
  (await getTranslations()).some((item) => item.id === id);

export const getRecitationId = (): Promise<number> =>
  cached("recitation", 24 * HOUR, async () => {
    const list = await getContentClient().content.v4.resources.recitations.list();
    const ids = new Set((list as unknown as Raw[]).map((item) => Number(item.id)));
    return (
      RECITATION_PREFERENCE.find((id) => ids.has(id)) ??
      [...ids][0] ??
      RECITATION_PREFERENCE[0]
    );
  });

// ---- Verses: mushaf pages and single ayahs ----

// The SDK takes field selections as flags and writes the comma list itself.
const WORD_FIELDS = { codeV2: true, lineNumber: true, pageNumber: true, textQpcHafs: true };

const verseQuery = (translationId: number | null, recitationId: number) => ({
  audio: recitationId,
  mushaf: MUSHAF_ID,
  wordFields: WORD_FIELDS,
  words: true,
  ...(translationId ? { translations: translationId } : {}),
});

const translationOf = (verse: Raw): string | null => {
  const first = (verse.translations as Raw[] | undefined)?.[0];
  return typeof first?.text === "string" ? stripHtml(first.text) : null;
};

const audioOf = (verse: Raw): string | null => {
  const url = (verse.audio as Raw | undefined)?.url;
  return typeof url === "string" && url ? audioFileUrl(url) : null;
};

/**
 * One mushaf page in the QCF V2 layout: glyph words grouped by line, plus the
 * page's verses with translation and ayah audio.
 */
export const getPage = (
  page: number,
  translationId: number | null,
): Promise<PageData | null> =>
  cached(`page2:${page}:${translationId ?? 0}`, 12 * HOUR, async () => {
    const recitationId = await getRecitationId();
    const verses: Raw[] = [];

    try {
      for (let cursor = 1; cursor; ) {
        const response = (await rawOp("versesByPageNumber")({
          path: { page_number: page },
          query: {
            ...verseQuery(translationId, recitationId),
            page: cursor,
            per_page: 50,
          },
        })) as { pagination?: { nextPage?: number | null }; verses?: Raw[] };

        verses.push(...(response.verses ?? []));
        cursor = response.pagination?.nextPage ?? 0;
      }
    } catch (error) {
      if (isNotFound(error)) {
        return null;
      }

      throw error;
    }

    if (verses.length === 0) {
      return null;
    }

    const lines = new Map<number, MushafLine>();
    for (const verse of verses) {
      const key = String(verse.verseKey);
      for (const word of (verse.words as Raw[] | undefined) ?? []) {
        const lineNo = Number(word.lineNumber);
        const line = lines.get(lineNo) ?? { line: lineNo, words: [] };
        line.words.push({
          end: word.charTypeName === "end",
          glyph: String(word.codeV2 ?? ""),
          key,
          text: String(word.textQpcHafs ?? ""),
        });
        lines.set(lineNo, line);
      }
    }

    return {
      lines: [...lines.values()].sort((a, b) => a.line - b.line),
      page,
      verses: verses.map((verse) => {
        const key = String(verse.verseKey);
        return {
          audio: audioOf(verse),
          chapter: chapterOf(key),
          hizb: Number(verse.hizbNumber),
          juz: Number(verse.juzNumber),
          key,
          number: Number(verse.verseNumber),
          translation: translationOf(verse),
        };
      }),
    };
  });

const getVerse = (
  key: string,
  translationId: number | null,
): Promise<DuaVerse | null> =>
  cached(`verse2:${key}:${translationId ?? 0}`, 12 * HOUR, async () => {
    try {
      const recitationId = await getRecitationId();
      const response = (await rawOp("versesByVerseKey")({
        path: { verse_key: key },
        query: verseQuery(translationId, recitationId),
      })) as { verse?: Raw };
      const verse = response.verse;
      if (!verse) {
        return null;
      }

      return {
        audio: audioOf(verse),
        key,
        translation: translationOf(verse),
        words: ((verse.words as Raw[] | undefined) ?? []).map((word) => ({
          end: word.charTypeName === "end",
          glyph: String(word.codeV2 ?? ""),
          key,
          page: Number(word.pageNumber ?? verse.pageNumber),
          text: String(word.textQpcHafs ?? ""),
        })),
      };
    } catch (error) {
      if (isNotFound(error)) {
        return null;
      }

      throw error;
    }
  });

/**
 * The Quranic duas for the deceased, straight from the Content API. No dua
 * text is written by the app.
 */
export const getDuaVerses = async (translationId: number | null): Promise<DuaVerse[]> => {
  const wanted = await Promise.all(
    DUA_VERSE_KEYS.map((key) => getVerse(key, translationId)),
  );
  const found = wanted.filter((verse): verse is DuaVerse => verse !== null);
  if (found.length > 0) {
    return found;
  }

  const standIns = await Promise.all(
    PRELIVE_DUA_VERSE_KEYS.map((key) => getVerse(key, translationId)),
  );
  return standIns.filter((verse): verse is DuaVerse => verse !== null);
};

/**
 * The verses shown during a Ramadan khatam, straight from the Content API.
 * A verse the API cannot serve is left out rather than replaced.
 */
export const getRamadanVerses = async (translationId: number | null, lastTen: boolean): Promise<DuaVerse[]> => {
  const keys = lastTen ? [...RAMADAN_VERSE_KEYS, ...LAST_TEN_VERSE_KEYS] : [...RAMADAN_VERSE_KEYS];
  const wanted = await Promise.all(keys.map((key) => getVerse(key, translationId).catch(() => null)));
  return wanted.filter((verse): verse is DuaVerse => verse !== null);
};

/** The opening basmalah (1:1) as mushaf glyphs, shown above each surah. */
export const getBasmalah = (): Promise<DuaVerse | null> => getVerse("1:1", null);

// ---- Tafsir ----

const TAFSIR_PREFERENCE: Record<Locale, number[]> = {
  ar: [16, 926],
  en: [169, 168],
  id: [169],
  ms: [169],
  ur: [159, 160],
};

export const getTafsirNote = (key: string, locale: Locale): Promise<TafsirNote | null> =>
  cached(`tafsir:${key}:${locale}`, 12 * HOUR, async () => {
    const available = await cached("tafsirs", 24 * HOUR, async () => {
      const list = await getContentClient().content.v4.resources.tafsirs.list();
      return new Set((list as unknown as Raw[]).map((item) => Number(item.id)));
    });

    const tafsirId = TAFSIR_PREFERENCE[locale].find((id) => available.has(id));
    if (!tafsirId) {
      return null;
    }

    try {
      const response = (await rawOp("listAyahTafsirs")({
        path: { ayah_key: key, resource_id: tafsirId, tafsir_id: tafsirId },
      })) as { tafsir?: Raw; tafsirs?: Raw[] };
      const tafsir = response.tafsir ?? response.tafsirs?.[0];
      const text = typeof tafsir?.text === "string" ? stripHtml(tafsir.text) : "";
      if (!text) {
        return null;
      }

      // A glimpse, not the full commentary: the opening passage only.
      const glimpse = text.length > 700 ? `${text.slice(0, 700).replace(/\s+\S*$/, "")}…` : text;
      return {
        key,
        source: String(tafsir?.resourceName ?? ""),
        text: glimpse,
      };
    } catch (error) {
      if (isNotFound(error)) {
        return null;
      }

      throw error;
    }
  });
