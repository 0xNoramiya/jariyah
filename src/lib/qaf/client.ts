import "server-only";

import { z } from "zod";

import { getConfig } from "@/lib/env";
import type { Shelf } from "@/lib/library/shelves";

/**
 * The only door to the Qaf library: classical books, in Arabic, read by
 * passage. Text is fetched when it is asked for and kept in a short-lived
 * in-process cache; only passage IDs are ever stored.
 */

const API_BASE = "https://api.qaf.ai/v1";
const HOUR = 60 * 60 * 1000;
const CACHE_LIMIT = 600;

export class QafError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    /** For 429: `minute`, `week` or `invalid_keys`. */
    readonly reason: string | null,
  ) {
    super(`Qaf ${status} ${code}${reason ? ` (${reason})` : ""}`);
  }
}

const pageSchema = z.object({ page: z.number().nullable().optional(), vol: z.string().nullable().optional() });

const passageSchema = z.object({
  author: z.object({ id: z.number(), name: z.string(), nameArabic: z.string() }),
  book: z.object({ id: z.string(), title: z.string(), titleArabic: z.string() }),
  id: z.string().uuid(),
  pages: z.array(pageSchema).optional(),
  text: z.string(),
  title: z.string(),
  turathUrl: z.string().url(),
  url: z.string().url(),
});

export type QafPassage = z.infer<typeof passageSchema>;

const neighbourhoodSchema = passageSchema.extend({
  after: z.array(passageSchema).optional(),
  before: z.array(passageSchema).optional(),
});

export type QafNeighbourhood = z.infer<typeof neighbourhoodSchema>;

export type QafLocale = "ar" | "en";

/** Qaf names books and authors in Arabic or English only. */
export const qafLocale = (locale: string): QafLocale => (locale === "ar" || locale === "ur" ? "ar" : "en");

export const isQafConfigured = (): boolean => Boolean(getConfig().qafApiKey);

const globalForCache = globalThis as unknown as {
  jariyahQafCache?: Map<string, { expiresAt: number; value: Promise<unknown> }>;
};
const cache = (globalForCache.jariyahQafCache ??= new Map());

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

const call = async (
  path: string,
  init: { body?: unknown; method: "GET" | "POST"; revalidate?: number },
): Promise<unknown> => {
  const key = getConfig().qafApiKey;
  if (!key) {
    throw new QafError(503, "NOT_CONFIGURED", null);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    // A passage read may be reused for a while, across server instances: the
    // library allows 60 requests a minute. A search is never reused.
    ...(init.revalidate ? { next: { revalidate: init.revalidate } } : { cache: "no-store" as const }),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    method: init.method,
    signal: AbortSignal.timeout(35_000),
  });

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body ?? {}) as { code?: unknown; data?: { reason?: unknown } };
    throw new QafError(
      response.status,
      typeof error.code === "string" ? error.code : "UNKNOWN",
      typeof error.data?.reason === "string" ? error.data.reason : null,
    );
  }

  return body;
};

/**
 * The library also holds books by authors of our own time. This app looks only
 * at authors who died by this Hijri year (about 1931 CE), which also leaves
 * out anyone whose year of death the catalogue does not record.
 */
export const LATEST_DEATH_YEAR_AH = 1350;

/**
 * Searches one shelf. Each call uses one of the account's weekly searches, so
 * only the library lookup calls this, inside its own budget.
 */
export const searchShelf = async (
  query: string,
  shelf: Shelf,
  options: { excludeIds?: string[]; limit?: number } = {},
): Promise<QafPassage[]> => {
  const excludeIds = (options.excludeIds ?? []).slice(-200);
  const body = await call("/search", {
    body: {
      filters: { deathYearAH: { lte: LATEST_DEATH_YEAR_AH }, genres: [shelf] },
      limit: options.limit ?? 6,
      locale: "en",
      query,
      ...(excludeIds.length > 0 ? { excludeIds } : {}),
    },
    method: "POST",
  });

  return z.object({ results: z.array(passageSchema) }).parse(body).results;
};

/** One passage with the passages printed around it. Reading does not use the search allowance. */
export const readAround = (id: string, radius: number, locale: QafLocale = "en"): Promise<QafNeighbourhood> =>
  cached(`around:${id}:${radius}:${locale}`, 12 * HOUR, async () =>
    neighbourhoodSchema.parse(
      await call(`/passages/${encodeURIComponent(id)}?radius=${radius}&locale=${locale}`, { method: "GET" }),
    ),
  );

/** One passage as the library holds it, or null when the library no longer has it. */
export const getPassage = (id: string, locale: QafLocale): Promise<QafPassage | null> =>
  cached(`passage:${id}:${locale}`, 12 * HOUR, async () => {
    try {
      return passageSchema.parse(
        await call(`/passages/${encodeURIComponent(id)}?radius=0&locale=${locale}`, {
          method: "GET",
          revalidate: 12 * 60 * 60,
        }),
      );
    } catch (error) {
      if (error instanceof QafError && (error.status === 404 || error.status === 422)) {
        return null;
      }

      throw error;
    }
  });
