import "server-only";

import { eq } from "drizzle-orm";

import { isLocale, type Locale } from "@/lib/constants";
import { getDb, schema } from "@/lib/db";

const known = new Map<string, { expiresAt: number; locale: Locale | null }>();

/** The language a memorial's family chose, remembered briefly. */
export const memorialLocale = async (slug: string): Promise<Locale | null> => {
  const hit = known.get(slug);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.locale;
  }

  try {
    const [row] = await getDb()
      .select({ locale: schema.memorials.locale })
      .from(schema.memorials)
      .where(eq(schema.memorials.slug, slug))
      .limit(1);
    const locale = isLocale(row?.locale) ? row.locale : null;
    if (known.size > 500) {
      known.clear();
    }

    known.set(slug, { expiresAt: Date.now() + 5 * 60_000, locale });
    return locale;
  } catch {
    return null;
  }
};
