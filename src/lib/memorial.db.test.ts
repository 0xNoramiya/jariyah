import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Runs against the Postgres in DATABASE_URL and is skipped without one.
// Quran Foundation calls and cookies are stubbed: this file tests the claim rules.

vi.mock("@/lib/session", () => ({
  readAuth: async () => null,
  readGuestReaderId: () => null,
  writeGuestReaderId: () => undefined,
}));

vi.mock("@/lib/qf/content", async () => {
  const { JUZ_RANGES } = await import("@/lib/qf/structure");
  return {
    getPartRanges: async () =>
      JUZ_RANGES.map(([verseFrom, verseTo], index) => ({ partNo: index + 1, verseFrom, verseTo })),
    isKnownTranslation: async () => true,
  };
});

import { getDb, getSql, schema } from "@/lib/db";
import type { Memorial } from "@/lib/db/schema";
import {
  claimPart,
  createMemorial,
  finishPart,
  getMemorialBySlug,
  getState,
  launchGoodPath,
  nextAnniversary,
  releaseExpiredClaims,
  releasePart,
  saveProgress,
  type Viewer,
} from "@/lib/memorial";
import { addDays, nightIsOverAt, ramadanAround } from "@/lib/ramadan";

const guest = (): Viewer => ({ isOrganiser: false, name: null, reader: null, sub: null });

const asReader = async (readerId: string): Promise<Viewer> => {
  const [reader] = await getDb().select().from(schema.readers).where(eq(schema.readers.id, readerId));
  return { isOrganiser: false, name: null, reader, sub: null };
};

describe.skipIf(!process.env.DATABASE_URL)("claims", () => {
  let memorial: Memorial;

  beforeAll(async () => {
    const created = await createMemorial(
      { locale: "en", nameLatin: "Test Memorial", passedOn: "2026-12-01", translationId: 0 },
      "test-organiser",
    );
    if (!created.ok) {
      throw new Error(`could not create a memorial: ${created.error}`);
    }

    memorial = (await getMemorialBySlug(created.slug)) as Memorial;
  });

  afterAll(async () => {
    if (memorial) {
      await getDb().delete(schema.memorials).where(eq(schema.memorials.id, memorial.id));
    }
  });

  it("opens with thirty open parts", async () => {
    const state = await getState(memorial, guest());
    expect(state.counts).toMatchObject({ claimed: 0, done: 0, open: 30, total: 30 });
  });

  it("gives a part to exactly one of many readers who tap at once", async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => claimPart(memorial, 5, guest())));

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok).every((result) => !result.ok && result.error === "taken")).toBe(true);
  });

  it("lets a reader hold one part at a time", async () => {
    const first = await claimPart(memorial, 6, guest());
    expect(first.ok).toBe(true);
    if (!first.ok) {
      return;
    }

    const second = await claimPart(memorial, 7, await asReader(first.readerId));
    expect(second).toMatchObject({ error: "has_claim", ok: false, partNo: 6 });
  });

  it("lets only the holder give a part back or finish it", async () => {
    const held = await claimPart(memorial, 8, guest());
    const other = await claimPart(memorial, 9, guest());
    expect(held.ok && other.ok).toBe(true);
    if (!held.ok || !other.ok) {
      return;
    }

    const stranger = await asReader(other.readerId);
    expect(await releasePart(memorial, 8, stranger)).toMatchObject({ error: "not_yours", ok: false });
    expect((await finishPart(memorial, 8, stranger)).ok).toBe(false);

    const holder = await asReader(held.readerId);
    expect((await finishPart(memorial, 8, holder)).ok).toBe(true);

    const state = await getState(memorial, holder);
    expect(state.parts.find((part) => part.no === 8)?.status).toBe("done");

    // A finished part stays finished.
    expect((await releasePart(memorial, 8, holder)).ok).toBe(false);
    expect((await claimPart(memorial, 8, guest())).ok).toBe(false);
  });

  it("quietly returns an unfinished part once its window has passed", async () => {
    const held = await claimPart(memorial, 10, guest());
    expect(held.ok).toBe(true);

    await getDb().execute(sql`
      update parts set expires_at = now() - interval '1 minute'
       where part_no = 10 and khatam_id in (select id from khatams where memorial_id = ${memorial.id})
    `);
    expect(await releaseExpiredClaims(memorial.id)).toBe(1);

    const state = await getState(memorial, guest());
    expect(state.parts.find((part) => part.no === 10)?.status).toBe("open");
    expect((await claimPart(memorial, 10, guest())).ok).toBe(true);
  });

  it("counts a reader as reading now while their page reports in, and says nothing of who", async () => {
    const before = (await getState(memorial, guest())).counts.readingNow;
    const held = await claimPart(memorial, 12, guest(), { displayName: "Maryam" });
    expect(held.ok).toBe(true);
    if (!held.ok) {
      return;
    }

    const reader = await asReader(held.readerId);
    expect((await saveProgress(memorial, 12, reader, { addSeconds: 30, lastPage: 222 })).ok).toBe(true);
    const during = await getState(memorial, guest());
    expect(during.counts.readingNow).toBe(before + 1);
    expect(JSON.stringify(during)).not.toContain("Maryam");

    // Closing the part ends it at once; so does a page that has stopped reporting.
    expect((await saveProgress(memorial, 12, reader, { leaving: true })).ok).toBe(true);
    expect((await getState(memorial, guest())).counts.readingNow).toBe(before);

    await saveProgress(memorial, 12, reader, {});
    await getDb().execute(sql`
      update progress set seen_at = now() - interval '10 minutes' where reader_id = ${held.readerId}
    `);
    expect((await getState(memorial, guest())).counts.readingNow).toBe(before);

    // Nobody but the holder can report in for a part.
    expect(await saveProgress(memorial, 12, guest(), {})).toMatchObject({ error: "not_yours", ok: false });
  });

  it("never puts a reader's name in the public state", async () => {
    const named = await claimPart(memorial, 11, guest(), { displayName: "Zaynab", showNameToFamily: true });
    expect(named.ok).toBe(true);

    expect(JSON.stringify(await getState(memorial, guest()))).not.toContain("Zaynab");
  });
});

describe.skipIf(!process.env.DATABASE_URL)("a Ramadan khatam", () => {
  const today = new Date().toISOString().slice(0, 10);
  const coming = ramadanAround(today);
  const details = { locale: "en", nameLatin: "Test Ramadan", passedOn: "2026-05-09", translationId: 0 };
  let memorial: Memorial;

  beforeAll(async () => {
    const created = await createMemorial({ ...details, ramadanFirstFast: coming.firstFast }, "test-organiser");
    if (!created.ok) {
      throw new Error(`could not create a Ramadan khatam: ${created.error}`);
    }

    memorial = (await getMemorialBySlug(created.slug)) as Memorial;
  });

  afterAll(async () => {
    if (memorial) {
      await getDb().delete(schema.memorials).where(eq(schema.memorials.id, memorial.id));
    }
  });

  it("carries the family's first day of fasting and the month's length", async () => {
    const state = await getState(memorial, guest());
    expect(state.ramadan).toEqual(coming);
  });

  it("takes a first day a little apart from the calculated one, as a sighting may be", async () => {
    const created = await createMemorial({ ...details, ramadanFirstFast: addDays(coming.firstFast, 1) }, "test-organiser");
    expect(created.ok).toBe(true);
    if (created.ok) {
      await getDb().delete(schema.memorials).where(eq(schema.memorials.slug, created.slug));
    }
  });

  it("refuses a first day that is no Ramadan, or one already over", async () => {
    // Twelve days before the month is outside any sighting; the month a year back has ended.
    for (const ramadanFirstFast of [addDays(coming.firstFast, -12), addDays(coming.firstFast, -354), "not a date"]) {
      const created = await createMemorial({ ...details, ramadanFirstFast }, "test-organiser");
      expect(created, String(ramadanFirstFast)).toMatchObject({ error: "invalid", ok: false });
    }
  });

  it("holds a part chosen ahead until its own night has passed", async () => {
    const claimed = await claimPart(memorial, 20, guest());
    expect(claimed.ok).toBe(true);
    if (!claimed.ok) {
      return;
    }

    const state = await getState(memorial, await asReader(claimed.readerId));
    const mine = state.parts.find((part) => part.no === 20);
    const nightOver = nightIsOverAt(coming.firstFast, 20);
    const usualHold = Date.now() + state.khatam.claimHours * 3_600_000;

    expect(mine?.mine).toBe(true);
    // Whichever is later: the usual hold, or the end of the part's night.
    expect(new Date(mine?.expiresAt ?? 0).getTime()).toBeGreaterThanOrEqual(nightOver.getTime());
    if (nightOver.getTime() > usualHold) {
      expect(new Date(mine?.expiresAt ?? 0).toISOString()).toBe(nightOver.toISOString());
    }
  });

  it("still lets a reader hold only one part", async () => {
    const first = await claimPart(memorial, 3, guest());
    expect(first.ok).toBe(true);
    if (!first.ok) {
      return;
    }

    expect(await claimPart(memorial, 4, await asReader(first.readerId))).toMatchObject({ error: "has_claim", ok: false, partNo: 3 });
  });
});

afterAll(async () => {
  if (process.env.DATABASE_URL) {
    await getSql().end({ timeout: 2 });
  }
});

describe("reminder dates", () => {
  it("puts the anniversary a year on, not on the day of passing", () => {
    expect(nextAnniversary("2026-12-10", new Date("2026-12-09T18:00:00Z"))).toBe("2027-12-10");
    expect(nextAnniversary("2026-12-10", new Date("2026-12-10T08:00:00Z"))).toBe("2027-12-10");
    expect(nextAnniversary("2020-03-05", new Date("2026-12-10T08:00:00Z"))).toBe("2027-03-05");
  });
});

describe("sadaqah link", () => {
  it("accepts only LaunchGood campaign addresses", () => {
    expect(launchGoodPath("https://www.launchgood.com/v4/campaign/a_well_in_their_name")).toBe("/v4/campaign/a_well_in_their_name");
    expect(launchGoodPath("https://launchgood.com/campaign/x1")).toBe("/campaign/x1");
    expect(launchGoodPath("http://www.launchgood.com/campaign/x1")).toBeNull();
    expect(launchGoodPath("https://launchgood.com.evil.example/campaign/x1")).toBeNull();
    expect(launchGoodPath("https://evil.example/?u=https://www.launchgood.com/campaign/x1")).toBeNull();
    expect(launchGoodPath("javascript:alert(1)")).toBeNull();
    expect(launchGoodPath("")).toBeNull();
  });
});
