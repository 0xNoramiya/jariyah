import "server-only";

import { createHash } from "node:crypto";

import { and, eq, gt, sql } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import { getConfig } from "@/lib/env";
import { isShelf, type LookupStatus, type PassageRef } from "@/lib/library/shelves";

/**
 * What the library keeps between requests: a daily count of model calls, and
 * the passage IDs found for a question, under a hash of the question. Neither
 * the question nor any passage text is stored.
 */

const KEEP_DAYS = 30;

export type UsageKind = "announcement" | "lookup";

const normalise = (question: string): string => question.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

export const hashQuestion = (question: string): string =>
  createHash("sha256").update(normalise(question)).digest("hex");

export interface StoredLookup {
  passages: PassageRef[];
  status: LookupStatus;
}

export const recallLookup = async (hash: string): Promise<StoredLookup | null> => {
  const [row] = await getDb()
    .select({ passages: schema.libraryLookups.passages, status: schema.libraryLookups.status })
    .from(schema.libraryLookups)
    .where(
      and(
        eq(schema.libraryLookups.questionHash, hash),
        gt(schema.libraryLookups.createdAt, new Date(Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000)),
      ),
    )
    .limit(1);

  if (!row || (row.status !== "found" && row.status !== "nothing_found" && row.status !== "out_of_scope")) {
    return null;
  }

  const passages = Array.isArray(row.passages)
    ? (row.passages as unknown[]).filter(
        (item): item is PassageRef =>
          Boolean(item) && typeof (item as PassageRef).id === "string" && isShelf((item as PassageRef).shelf),
      )
    : [];

  return { passages, status: row.status };
};

export const keepLookup = async (hash: string, lookup: StoredLookup): Promise<void> => {
  await getDb()
    .insert(schema.libraryLookups)
    .values({ passages: lookup.passages, questionHash: hash, status: lookup.status })
    .onConflictDoUpdate({
      set: { createdAt: new Date(), passages: lookup.passages, status: lookup.status },
      target: schema.libraryLookups.questionHash,
    });
};

/**
 * Takes one of today's model calls, or says there are none left. The count is
 * for the whole site and resets with the UTC day.
 */
export const takeAllowance = async (kind: UsageKind): Promise<boolean> => {
  const limit = getConfig().libraryDailyLimit;
  if (limit <= 0) {
    return false;
  }

  const day = new Date().toISOString().slice(0, 10);
  const taken = await getDb()
    .insert(schema.libraryUsage)
    .values({ count: 1, day, kind })
    .onConflictDoUpdate({
      set: { count: sql`${schema.libraryUsage.count} + 1` },
      setWhere: sql`${schema.libraryUsage.count} < ${limit}`,
      target: [schema.libraryUsage.day, schema.libraryUsage.kind],
    })
    .returning({ count: schema.libraryUsage.count });

  return taken.length > 0;
};
