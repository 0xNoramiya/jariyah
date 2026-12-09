import "server-only";

import crypto from "node:crypto";

import { and, asc, desc, eq, sql } from "drizzle-orm";

import {
  CLAIM_HOUR_CHOICES,
  DEFAULT_CLAIM_HOURS,
  LOCALES,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_REMEMBRANCE_LENGTH,
  READING_NOW_SECONDS,
  type Locale,
} from "@/lib/constants";
import { getDb, schema } from "@/lib/db";
import type { Khatam, Memorial, Reader } from "@/lib/db/schema";
import { getConfig } from "@/lib/env";
import { notifyMemorial } from "@/lib/events";
import { getPartRanges, isKnownTranslation } from "@/lib/qf/content";
import { isValidPartNo, type PartUnit } from "@/lib/qf/structure";
import { addDays as addDaysTo, nightIsOverAt, nightOfPart, planFor, planOfStored } from "@/lib/ramadan";
import {
  readAuth,
  readGuestReaderId,
  writeGuestReaderId,
} from "@/lib/session";
import type {
  MemorialState,
  OrganiserView,
  PartStatus,
  ReminderKind,
} from "@/lib/memorial-types";

const { duas, khatams, listens, memorials, notes, organisers, parts, progress, readers, reminders, reports } =
  schema;

export type ServiceResult<T = object> =
  | ({ ok: true } & T)
  | { error: ServiceError; ok: false; partNo?: number };

export type ServiceError =
  | "closed"
  | "forbidden"
  | "has_claim"
  | "invalid"
  | "not_found"
  | "not_yours"
  | "taken"
  | "unavailable";

export interface Viewer {
  /** The signed-in session, with Quran ID or as a guest. Organiser rights hang on this. */
  account?: string | null;
  isOrganiser: boolean;
  /** The family member who created the page. */
  isOwner?: boolean;
  name: string | null;
  reader: Reader | null;
  /** Quran ID subject. Null for a guest, whose reading is credited nowhere else. */
  sub: string | null;
}

// ---- Helpers ----

const SLUG_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

const createSlug = (): string =>
  Array.from({ length: 10 }, () =>
    SLUG_ALPHABET.charAt(crypto.randomInt(SLUG_ALPHABET.length)),
  ).join("");

const cleanText = (value: unknown, max: number): string =>
  typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)
    : "";

const isIsoDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const addDays = (isoDate: string, days: number): string => {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** The first anniversary still ahead, never the day of passing itself. */
export const nextAnniversary = (isoDate: string, now: Date = new Date()): string => {
  const passed = new Date(`${isoDate}T00:00:00Z`);
  const candidate = new Date(Date.UTC(passed.getUTCFullYear() + 1, passed.getUTCMonth(), passed.getUTCDate()));
  while (candidate.getTime() <= now.getTime()) {
    candidate.setUTCFullYear(candidate.getUTCFullYear() + 1);
  }

  return candidate.toISOString().slice(0, 10);
};

const REMINDER_OFFSETS: Record<Exclude<ReminderKind, "anniversary">, number> = {
  day100: 100,
  day40: 40,
  day7: 7,
};

export const REMINDER_KINDS: readonly ReminderKind[] = [
  "day7",
  "day40",
  "day100",
  "anniversary",
];

// ---- Reading ----

export const getMemorialBySlug = async (slug: string): Promise<Memorial | null> => {
  if (!/^[a-z0-9]{6,24}$/.test(slug)) {
    return null;
  }

  const [memorial] = await getDb()
    .select()
    .from(memorials)
    .where(eq(memorials.slug, slug))
    .limit(1);
  return memorial ?? null;
};

const getCurrentKhatam = async (memorialId: string): Promise<Khatam | null> => {
  const [khatam] = await getDb()
    .select()
    .from(khatams)
    .where(eq(khatams.memorialId, memorialId))
    .orderBy(desc(khatams.round))
    .limit(1);
  return khatam ?? null;
};

/** Who is looking: a signed-in Quran ID user, a guest with a reader cookie, or nobody yet. */
export const resolveViewer = async (memorial: Memorial): Promise<Viewer> => {
  const db = getDb();
  const auth = await readAuth();
  const quranId = auth && !auth.guest ? auth.sub : null;
  let reader: Reader | null = null;
  let isOrganiser = false;
  let isOwner = false;

  if (auth) {
    const [[organiser], [own]] = await Promise.all([
      db
        .select({ role: organisers.role })
        .from(organisers)
        .where(and(eq(organisers.memorialId, memorial.id), eq(organisers.qfSub, auth.sub)))
        .limit(1),
      quranId
        ? db
            .select()
            .from(readers)
            .where(and(eq(readers.memorialId, memorial.id), eq(readers.qfSub, quranId)))
            .limit(1)
        : Promise.resolve<Reader[]>([]),
    ]);
    isOrganiser = Boolean(organiser);
    isOwner = organiser?.role === "owner";
    reader = own ?? null;
  }

  if (!reader) {
    const guestId = readGuestReaderId(memorial.slug);
    if (guestId && /^[0-9a-f-]{36}$/.test(guestId)) {
      const [guest] = await db
        .select()
        .from(readers)
        .where(and(eq(readers.id, guestId), eq(readers.memorialId, memorial.id)))
        .limit(1);
      // A guest reader that already belongs to another Quran ID is not this viewer.
      if (guest && (!guest.qfSub || guest.qfSub === quranId)) {
        reader = guest;
      }
    }
  }

  return {
    account: auth?.sub ?? null,
    isOrganiser,
    isOwner,
    name: auth?.name ?? null,
    reader,
    sub: quranId,
  };
};

/** Unfinished claims past their window return to the pool, with no message to anyone. */
export const releaseExpiredClaims = async (memorialId?: string): Promise<number> => {
  const db = getDb();
  const released = await db.execute<{ memorial_id: string }>(sql`
    update parts p
       set status = 'open', reader_id = null, claimed_at = null, expires_at = null
      from khatams k
     where p.khatam_id = k.id
       and p.status = 'claimed'
       and p.expires_at < now()
       ${memorialId ? sql`and k.memorial_id = ${memorialId}` : sql``}
    returning k.memorial_id
  `);

  const touched = new Set(released.map((row) => row.memorial_id));
  await Promise.all([...touched].map((id) => notifyMemorial(id)));
  return released.length;
};

export const getState = async (
  memorial: Memorial,
  viewer: Viewer,
): Promise<MemorialState> => {
  const db = getDb();
  await releaseExpiredClaims(memorial.id);

  const khatam = await getCurrentKhatam(memorial.id);
  if (!khatam) {
    throw new Error(`Memorial ${memorial.slug} has no khatam.`);
  }

  const [partRows, [totals], approvedNotes] = await Promise.all([
    db
      .select({
        expiresAt: parts.expiresAt,
        partNo: parts.partNo,
        readerId: parts.readerId,
        status: parts.status,
        verseFrom: parts.verseFrom,
        verseTo: parts.verseTo,
      })
      .from(parts)
      .where(eq(parts.khatamId, khatam.id))
      .orderBy(asc(parts.partNo)),
    db.execute<{ duas: number; khatams_done: number; listens: number; readers: number; reading_now: number }>(sql`
      select
        (select count(*)::int from duas where memorial_id = ${memorial.id}) as duas,
        (select count(*)::int
           from progress g join parts p on p.id = g.part_id
          where p.khatam_id = ${khatam.id} and p.status = 'claimed'
            and g.seen_at > now() - make_interval(secs => ${READING_NOW_SECONDS})) as reading_now,
        (select count(*)::int from listens where memorial_id = ${memorial.id}) as listens,
        (select count(distinct p.reader_id)::int
           from parts p join khatams k on k.id = p.khatam_id
          where k.memorial_id = ${memorial.id} and p.status = 'done') as readers,
        (select count(*)::int from khatams
          where memorial_id = ${memorial.id} and completed_at is not null) as khatams_done
    `),
    db
      .select({ body: notes.body, id: notes.id })
      .from(notes)
      .where(and(eq(notes.memorialId, memorial.id), eq(notes.status, "approved")))
      .orderBy(desc(notes.createdAt))
      .limit(30),
  ]);

  const readerId = viewer.reader?.id ?? null;
  const done = partRows.filter((part) => part.status === "done").length;
  const claimed = partRows.filter((part) => part.status === "claimed").length;

  return {
    counts: {
      claimed,
      done,
      duas: totals?.duas ?? 0,
      khatamsDone: totals?.khatams_done ?? 0,
      listens: totals?.listens ?? 0,
      open: partRows.length - done - claimed,
      readers: totals?.readers ?? 0,
      readingNow: totals?.reading_now ?? 0,
      total: partRows.length,
    },
    khatam: {
      claimHours: khatam.claimHours,
      completedAt: khatam.completedAt?.toISOString() ?? null,
      round: khatam.round,
      targetCount: khatam.targetCount,
      unit: khatam.unit as PartUnit,
    },
    locale: memorial.locale as Locale,
    nameArabic: memorial.nameArabic,
    nameLatin: memorial.nameLatin,
    notes: approvedNotes,
    parts: partRows.map((part) => {
      const mine = Boolean(readerId && part.readerId === readerId);
      return {
        expiresAt: mine && part.status === "claimed" ? part.expiresAt?.toISOString() ?? null : null,
        mine,
        no: part.partNo,
        status: part.status as PartStatus,
        verseFrom: part.verseFrom,
        verseTo: part.verseTo,
      };
    }),
    passedOn: memorial.passedOn,
    ramadan: memorial.ramadanFirstFast ? planOfStored(memorial.ramadanFirstFast) : null,
    remembrance: memorial.remembrance,
    sadaqahUrl: memorial.launchgoodCampaignId ? `${LAUNCHGOOD_ORIGIN}${memorial.launchgoodCampaignId}` : null,
    slug: memorial.slug,
    status: memorial.status as MemorialState["status"],
    translationId: memorial.translationId || null,
    viewer: {
      isOrganiser: viewer.isOrganiser,
      isOwner: Boolean(viewer.isOwner),
      readerName: viewer.reader?.displayName || null,
      signedIn: Boolean(viewer.sub),
      signedInName: viewer.name,
    },
  };
};

// ---- Creating ----

export interface CreateMemorialInput {
  claimHours?: unknown;
  locale?: unknown;
  nameArabic?: unknown;
  nameLatin?: unknown;
  passedOn?: unknown;
  /** The family's first day of fasting, for a khatam read over the nights of Ramadan. */
  ramadanFirstFast?: unknown;
  remembrance?: unknown;
  reminders?: unknown;
  targetCount?: unknown;
  translationId?: unknown;
  unit?: unknown;
}

export const createMemorial = async (
  input: CreateMemorialInput,
  organiserSub: string,
): Promise<ServiceResult<{ slug: string }>> => {
  const nameLatin = cleanText(input.nameLatin, MAX_NAME_LENGTH);
  const nameArabic = cleanText(input.nameArabic, MAX_NAME_LENGTH) || null;
  const remembrance = cleanText(input.remembrance, MAX_REMEMBRANCE_LENGTH) || null;
  const locale = LOCALES.find((item) => item === input.locale);
  const unit: PartUnit = input.unit === "hizb" ? "hizb" : "juz";
  const claimHours = CLAIM_HOUR_CHOICES.find((hours) => hours === Number(input.claimHours)) ?? DEFAULT_CLAIM_HOURS;
  const targetCount = Math.min(Math.max(Math.trunc(Number(input.targetCount)) || 1, 1), 10);
  const today = new Date().toISOString().slice(0, 10);

  if (!nameLatin || !locale || !isIsoDate(input.passedOn) || input.passedOn > addDays(today, 1)) {
    return { error: "invalid", ok: false };
  }

  const passedOn = input.passedOn;

  // A Ramadan khatam needs a first day near a real Ramadan that is not already over.
  let ramadanFirstFast: string | null = null;
  if (input.ramadanFirstFast !== undefined && input.ramadanFirstFast !== null && input.ramadanFirstFast !== "") {
    const plan = isIsoDate(input.ramadanFirstFast) ? planFor(input.ramadanFirstFast) : null;
    if (!plan || addDaysTo(plan.firstFast, plan.nights) < today) {
      return { error: "invalid", ok: false };
    }

    ramadanFirstFast = plan.firstFast;
  }

  const requestedTranslation = Number(input.translationId);
  const translationId =
    Number.isInteger(requestedTranslation) &&
    requestedTranslation > 0 &&
    (await isKnownTranslation(requestedTranslation))
      ? requestedTranslation
      : 0;

  const ranges = await getPartRanges(unit);
  if (!ranges) {
    return { error: "unavailable", ok: false };
  }

  const reminderKinds = Array.isArray(input.reminders)
    ? REMINDER_KINDS.filter((kind) => (input.reminders as unknown[]).includes(kind))
    : [];

  const db = getDb();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const slug = createSlug();
    try {
      await db.transaction(async (tx) => {
        const [memorial] = await tx
          .insert(memorials)
          .values({ locale, nameArabic, nameLatin, passedOn, ramadanFirstFast, remembrance, slug, translationId })
          .returning({ id: memorials.id });

        await tx.insert(organisers).values({ memorialId: memorial.id, qfSub: organiserSub });

        const [khatam] = await tx
          .insert(khatams)
          .values({ claimHours, memorialId: memorial.id, targetCount, unit })
          .returning({ id: khatams.id });

        await tx.insert(parts).values(
          ranges.map((range) => ({
            khatamId: khatam.id,
            partNo: range.partNo,
            verseFrom: range.verseFrom,
            verseTo: range.verseTo,
          })),
        );

        if (reminderKinds.length > 0) {
          await tx.insert(reminders).values(
            reminderKinds.map((kind) => ({
              kind,
              memorialId: memorial.id,
              sendOn:
                kind === "anniversary"
                  ? nextAnniversary(passedOn)
                  : addDays(passedOn, REMINDER_OFFSETS[kind]),
            })),
          );
        }
      });

      return { ok: true, slug };
    } catch (error) {
      // Only a slug collision is worth another try.
      if (!/memorials_slug/.test((error as Error).message ?? "")) {
        throw error;
      }
    }
  }

  throw new Error("Could not allocate a memorial slug.");
};

// ---- Claiming, finishing, releasing ----

export interface ClaimInput {
  displayName?: unknown;
  showNameToFamily?: unknown;
}

/**
 * Holds a part for the claim window. The update only matches an open part, so
 * two readers can never hold the same one; a reader holds one part at a time.
 */
export const claimPart = async (
  memorial: Memorial,
  partNo: number,
  viewer: Viewer,
  input: ClaimInput = {},
): Promise<ServiceResult<{ partNo: number; readerId: string }>> => {
  if (memorial.status === "closed") {
    return { error: "closed", ok: false };
  }

  await releaseExpiredClaims(memorial.id);
  const khatam = await getCurrentKhatam(memorial.id);
  if (!khatam || khatam.completedAt || !isValidPartNo(khatam.unit as PartUnit, partNo)) {
    return { error: "invalid", ok: false };
  }

  const displayName = cleanText(input.displayName, 40);
  const showNameToFamily = input.showNameToFamily === true;
  let createdGuestId: string | null = null;

  // In a Ramadan khatam a part chosen ahead of time waits for its own night.
  // Only the first khatam follows the nights; a later round is read freely.
  const plan = memorial.ramadanFirstFast && khatam.round === 1 ? planOfStored(memorial.ramadanFirstFast) : null;
  const heldUntil = plan
    ? nightIsOverAt(plan.firstFast, nightOfPart(partNo, plan.nights, khatam.unit as PartUnit))
    : null;

  const result = await getDb().transaction(async (tx) => {
    let readerId = viewer.reader?.id ?? null;

    if (readerId) {
      await tx
        .update(readers)
        .set({
          displayName: displayName || viewer.reader?.displayName || "",
          showNameToFamily,
          // A guest who has since signed in keeps their reading under their Quran ID.
          ...(viewer.sub && !viewer.reader?.qfSub ? { qfSub: viewer.sub } : {}),
        })
        .where(eq(readers.id, readerId));
    } else {
      const [created] = await tx
        .insert(readers)
        .values({
          displayName: displayName || viewer.name || "",
          memorialId: memorial.id,
          qfSub: viewer.sub,
          showNameToFamily,
        })
        .returning({ id: readers.id });
      readerId = created.id;
      createdGuestId = created.id;
    }

    // Serialise this reader's claims so two taps cannot both pass the check below.
    await tx.execute(sql`select id from readers where id = ${readerId} for update`);

    const held = await tx
      .select({ partNo: parts.partNo })
      .from(parts)
      .where(and(eq(parts.khatamId, khatam.id), eq(parts.readerId, readerId), eq(parts.status, "claimed")));

    if (held.length > 0) {
      return held[0].partNo === partNo
        ? ({ ok: true, partNo, readerId } as const)
        : ({ error: "has_claim", ok: false, partNo: held[0].partNo } as const);
    }

    const claimed = await tx.execute<{ id: string }>(sql`
      update parts
         set status = 'claimed',
             reader_id = ${readerId},
             claimed_at = now(),
             expires_at = greatest(
               now() + make_interval(hours => ${khatam.claimHours}),
               ${heldUntil ? sql`${heldUntil.toISOString()}::timestamptz` : sql`now()`}
             )
       where khatam_id = ${khatam.id} and part_no = ${partNo} and status = 'open'
      returning id
    `);

    if (claimed.length === 0) {
      return { error: "taken", ok: false } as const;
    }

    return { ok: true, partNo, readerId } as const;
  });

  if (createdGuestId) {
    writeGuestReaderId(memorial.slug, createdGuestId);
  }

  if (result.ok) {
    await notifyMemorial(memorial.id);
  }

  return result;
};

export interface FinishResult {
  activeSeconds: number;
  alreadyCredited: boolean;
  khatamCompleted: boolean;
  partId: string;
  verseFrom: string;
  verseTo: string;
}

export const finishPart = async (
  memorial: Memorial,
  partNo: number,
  viewer: Viewer,
): Promise<ServiceResult<FinishResult>> => {
  const readerId = viewer.reader?.id;
  const khatam = await getCurrentKhatam(memorial.id);
  if (!readerId || !khatam) {
    return { error: "not_yours", ok: false };
  }

  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const finished = await tx.execute<{ id: string; verse_from: string; verse_to: string }>(sql`
      update parts
         set status = 'done', done_at = now(), expires_at = null
       where khatam_id = ${khatam.id} and part_no = ${partNo}
         and reader_id = ${readerId} and status = 'claimed'
      returning id, verse_from, verse_to
    `);

    const part = finished[0];
    if (!part) {
      return null;
    }

    const [left] = await tx.execute<{ remaining: number }>(sql`
      select count(*)::int as remaining from parts
       where khatam_id = ${khatam.id} and status <> 'done'
    `);

    let khatamCompleted = false;
    if ((left?.remaining ?? 1) === 0) {
      khatamCompleted = true;
      await tx.update(khatams).set({ completedAt: new Date() }).where(eq(khatams.id, khatam.id));

      if (khatam.round < khatam.targetCount) {
        await startRound(tx, khatam);
      } else {
        await tx.update(memorials).set({ status: "complete" }).where(eq(memorials.id, memorial.id));
      }
    }

    const [saved] = await tx
      .select({ activeSeconds: progress.activeSeconds, creditedToQf: progress.creditedToQf })
      .from(progress)
      .where(and(eq(progress.partId, part.id), eq(progress.readerId, readerId)))
      .limit(1);

    return {
      activeSeconds: saved?.activeSeconds ?? 0,
      alreadyCredited: saved?.creditedToQf ?? false,
      khatamCompleted,
      partId: part.id,
      verseFrom: part.verse_from,
      verseTo: part.verse_to,
    };
  });

  if (!result) {
    return { error: "not_yours", ok: false };
  }

  await notifyMemorial(memorial.id);
  return { ok: true, ...result };
};

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

const startRound = async (tx: Tx, previous: Khatam): Promise<void> => {
  const [next] = await tx
    .insert(khatams)
    .values({
      claimHours: previous.claimHours,
      goal: previous.goal,
      memorialId: previous.memorialId,
      round: previous.round + 1,
      surahId: previous.surahId,
      targetCount: Math.max(previous.targetCount, previous.round + 1),
      unit: previous.unit,
    })
    .returning({ id: khatams.id });

  await tx.execute(sql`
    insert into parts (khatam_id, part_no, verse_from, verse_to)
    select ${next.id}, part_no, verse_from, verse_to from parts where khatam_id = ${previous.id}
  `);
};

/** The organiser starts another khatam on the same page once one is complete. */
export const startAnotherKhatam = async (
  memorial: Memorial,
  viewer: Viewer,
): Promise<ServiceResult> => {
  if (!viewer.isOrganiser) {
    return { error: "forbidden", ok: false };
  }

  const khatam = await getCurrentKhatam(memorial.id);
  if (!khatam?.completedAt) {
    return { error: "invalid", ok: false };
  }

  await getDb().transaction(async (tx) => {
    await startRound(tx, khatam);
    await tx.update(memorials).set({ status: "open" }).where(eq(memorials.id, memorial.id));
  });

  await notifyMemorial(memorial.id);
  return { ok: true };
};

/** A reader hands a part back, or the organiser releases one. Silent either way. */
export const releasePart = async (
  memorial: Memorial,
  partNo: number,
  viewer: Viewer,
): Promise<ServiceResult> => {
  const khatam = await getCurrentKhatam(memorial.id);
  if (!khatam) {
    return { error: "not_found", ok: false };
  }

  const readerId = viewer.reader?.id ?? null;
  if (!viewer.isOrganiser && !readerId) {
    return { error: "not_yours", ok: false };
  }

  const released = await getDb().execute<{ id: string }>(sql`
    update parts
       set status = 'open', reader_id = null, claimed_at = null, expires_at = null
     where khatam_id = ${khatam.id} and part_no = ${partNo} and status = 'claimed'
       ${viewer.isOrganiser ? sql`` : sql`and reader_id = ${readerId}`}
    returning id
  `);

  if (released.length === 0) {
    return { error: "not_yours", ok: false };
  }

  await notifyMemorial(memorial.id);
  return { ok: true };
};

export interface ProgressInput {
  addSeconds?: unknown;
  lastPage?: unknown;
  lastVerse?: unknown;
  /** The reader is closing the part: they are no longer counted as reading now. */
  leaving?: unknown;
}

/**
 * Saves where a reader stopped and how long they have actively read. Each save
 * also marks the reader as present, which the memorial page shows as a count.
 */
export const saveProgress = async (
  memorial: Memorial,
  partNo: number,
  viewer: Viewer,
  input: ProgressInput,
): Promise<ServiceResult> => {
  const readerId = viewer.reader?.id;
  const khatam = await getCurrentKhatam(memorial.id);
  if (!readerId || !khatam) {
    return { error: "not_yours", ok: false };
  }

  const lastVerse =
    typeof input.lastVerse === "string" && /^\d{1,3}:\d{1,3}$/.test(input.lastVerse)
      ? input.lastVerse
      : null;
  const lastPage = Number.isInteger(input.lastPage) ? (input.lastPage as number) : null;
  const addSeconds = Math.min(Math.max(Math.trunc(Number(input.addSeconds)) || 0, 0), 180);

  const leaving = input.leaving === true;

  // "before" reads the row as it stood, so the save can tell an arrival from a routine report.
  const saved = await getDb().execute<{ part_id: string; was_present: boolean }>(sql`
    with target as (
      select p.id from parts p
       where p.khatam_id = ${khatam.id} and p.part_no = ${partNo}
         and p.reader_id = ${readerId} and p.status = 'claimed'
    ), before as (
      select g.seen_at from progress g join target t on t.id = g.part_id where g.reader_id = ${readerId}
    ), saved as (
      insert into progress (part_id, reader_id, last_verse, last_page, active_seconds, seen_at)
      select t.id, ${readerId}, ${lastVerse}, ${lastPage}, ${addSeconds}, ${leaving ? sql`null` : sql`now()`}
        from target t
      on conflict (part_id, reader_id) do update
         set last_verse = coalesce(excluded.last_verse, progress.last_verse),
             last_page = coalesce(excluded.last_page, progress.last_page),
             active_seconds = progress.active_seconds + excluded.active_seconds,
             seen_at = excluded.seen_at
      returning part_id
    )
    select s.part_id,
           coalesce((select seen_at > now() - make_interval(secs => ${READING_NOW_SECONDS}) from before), false) as was_present
      from saved s
  `);

  if (saved.length === 0) {
    return { error: "not_yours", ok: false };
  }

  // Pages watching the memorial hear of an arrival or a departure, not of every report in between.
  if (saved[0].was_present === leaving) {
    await notifyMemorial(memorial.id);
  }

  return { ok: true };
};

export const getProgress = async (
  memorial: Memorial,
  partNo: number,
  viewer: Viewer,
): Promise<{ lastPage: number | null; lastVerse: string | null } | null> => {
  const readerId = viewer.reader?.id;
  const khatam = await getCurrentKhatam(memorial.id);
  if (!readerId || !khatam) {
    return null;
  }

  const [row] = await getDb()
    .select({ lastPage: progress.lastPage, lastVerse: progress.lastVerse })
    .from(progress)
    .innerJoin(parts, eq(parts.id, progress.partId))
    .where(and(eq(parts.khatamId, khatam.id), eq(parts.partNo, partNo), eq(progress.readerId, readerId)))
    .limit(1);
  return row ?? null;
};

export const markCredited = async (partId: string, readerId: string): Promise<void> => {
  await getDb().execute(sql`
    insert into progress (part_id, reader_id, credited_to_qf)
    values (${partId}, ${readerId}, true)
    on conflict (part_id, reader_id) do update set credited_to_qf = true
  `);
};

// ---- Dua circle, listening, notes ----

export const recordDua = async (memorial: Memorial, viewer: Viewer): Promise<ServiceResult> => {
  if (memorial.status === "closed") {
    return { error: "closed", ok: false };
  }

  await getDb().insert(duas).values({ memorialId: memorial.id, readerId: viewer.reader?.id ?? null });
  await notifyMemorial(memorial.id);
  return { ok: true };
};

/** Listening is counted on its own and never as khatam reading. */
export const recordListen = async (
  memorial: Memorial,
  juz: number,
  viewer: Viewer,
): Promise<ServiceResult> => {
  if (memorial.status === "closed" || !isValidPartNo("juz", juz)) {
    return { error: "invalid", ok: false };
  }

  await getDb().insert(listens).values({ juz, memorialId: memorial.id, readerId: viewer.reader?.id ?? null });
  await notifyMemorial(memorial.id);
  return { ok: true };
};

/** A private note for the family; nobody else sees it until the organiser approves it. */
export const addNote = async (
  memorial: Memorial,
  viewer: Viewer,
  body: unknown,
): Promise<ServiceResult> => {
  const text = cleanText(body, MAX_NOTE_LENGTH);
  if (!text || memorial.status === "closed") {
    return { error: "invalid", ok: false };
  }

  await getDb().insert(notes).values({ body: text, memorialId: memorial.id, readerId: viewer.reader?.id ?? null });
  return { ok: true };
};

export const reportMemorial = async (memorial: Memorial, reason: unknown): Promise<void> => {
  await getDb().insert(reports).values({ memorialId: memorial.id, reason: cleanText(reason, 300) || null });
};

// ---- Organiser ----

export const getOrganiserView = async (memorial: Memorial): Promise<OrganiserView> => {
  const db = getDb();
  const khatam = await getCurrentKhatam(memorial.id);

  const [partRows, noteRows, reminderRows, organiserRows] = await Promise.all([
    khatam
      ? db
          .select({
            displayName: readers.displayName,
            doneAt: parts.doneAt,
            expiresAt: parts.expiresAt,
            partNo: parts.partNo,
            showName: readers.showNameToFamily,
            status: parts.status,
          })
          .from(parts)
          .leftJoin(readers, eq(readers.id, parts.readerId))
          .where(eq(parts.khatamId, khatam.id))
          .orderBy(asc(parts.partNo))
      : Promise.resolve([]),
    db
      .select({
        body: notes.body,
        createdAt: notes.createdAt,
        displayName: readers.displayName,
        id: notes.id,
        showName: readers.showNameToFamily,
        status: notes.status,
      })
      .from(notes)
      .leftJoin(readers, eq(readers.id, notes.readerId))
      .where(eq(notes.memorialId, memorial.id))
      .orderBy(desc(notes.createdAt))
      .limit(200),
    db.select({ kind: reminders.kind, sendOn: reminders.sendOn }).from(reminders).where(eq(reminders.memorialId, memorial.id)),
    db.select({ sub: organisers.qfSub }).from(organisers).where(eq(organisers.memorialId, memorial.id)),
  ]);

  return {
    organisers: organiserRows.length,
    notes: noteRows.map((note) => ({
      body: note.body,
      createdAt: note.createdAt.toISOString(),
      // The family sees a name only when the reader allowed it.
      from: note.showName && note.displayName ? note.displayName : null,
      id: note.id,
      status: note.status as OrganiserView["notes"][number]["status"],
    })),
    parts: partRows.map((part) => ({
      doneAt: part.doneAt?.toISOString() ?? null,
      expiresAt: part.expiresAt?.toISOString() ?? null,
      no: part.partNo,
      reader: part.showName && part.displayName ? part.displayName : null,
      status: part.status as PartStatus,
    })),
    reminders: reminderRows.map((reminder) => ({
      kind: reminder.kind as ReminderKind,
      sendOn: reminder.sendOn,
    })),
  };
};

export const setNoteStatus = async (
  memorial: Memorial,
  viewer: Viewer,
  noteId: string,
  status: "approved" | "hidden",
): Promise<ServiceResult> => {
  if (!viewer.isOrganiser) {
    return { error: "forbidden", ok: false };
  }

  if (!/^[0-9a-f-]{36}$/.test(noteId)) {
    return { error: "invalid", ok: false };
  }

  await getDb()
    .update(notes)
    .set({ status })
    .where(and(eq(notes.id, noteId), eq(notes.memorialId, memorial.id)));
  await notifyMemorial(memorial.id);
  return { ok: true };
};

export const setReminders = async (
  memorial: Memorial,
  viewer: Viewer,
  kinds: unknown,
): Promise<ServiceResult> => {
  if (!viewer.isOrganiser) {
    return { error: "forbidden", ok: false };
  }

  const wanted = Array.isArray(kinds) ? REMINDER_KINDS.filter((kind) => kinds.includes(kind)) : [];

  await getDb().transaction(async (tx) => {
    await tx.delete(reminders).where(eq(reminders.memorialId, memorial.id));
    if (wanted.length > 0) {
      await tx.insert(reminders).values(
        wanted.map((kind) => ({
          kind,
          memorialId: memorial.id,
          sendOn:
            kind === "anniversary"
              ? nextAnniversary(memorial.passedOn)
              : addDays(memorial.passedOn, REMINDER_OFFSETS[kind]),
        })),
      );
    }
  });

  return { ok: true };
};

export const setMemorialStatus = async (
  memorial: Memorial,
  viewer: Viewer,
  status: "closed" | "open",
): Promise<ServiceResult> => {
  if (!viewer.isOrganiser) {
    return { error: "forbidden", ok: false };
  }

  const khatam = await getCurrentKhatam(memorial.id);
  const next = status === "open" && khatam?.completedAt ? "complete" : status;
  await getDb().update(memorials).set({ status: next }).where(eq(memorials.id, memorial.id));
  await notifyMemorial(memorial.id);
  return { ok: true };
};

export const deleteMemorial = async (memorial: Memorial, viewer: Viewer): Promise<ServiceResult> => {
  // Only the family member who created the page removes it.
  if (!viewer.isOwner) {
    return { error: "forbidden", ok: false };
  }

  await getDb().delete(memorials).where(eq(memorials.id, memorial.id));
  await notifyMemorial(memorial.id);
  return { ok: true };
};

// ---- Co-organisers ----

const INVITE_DAYS = 7;

const signInvite = (memorialId: string, expires: number): string =>
  crypto.createHmac("sha256", getConfig().sessionSecret).update(`invite:${memorialId}:${expires}`).digest("base64url");

/** A link token that lets one more family member manage the page. Valid for a week. */
export const createOrganiserInvite = (memorial: Memorial): string => {
  const expires = Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000;
  return `${expires}.${signInvite(memorial.id, expires)}`;
};

export const isValidOrganiserInvite = (memorial: Memorial, token: unknown): boolean => {
  const [expiresText, signature] = typeof token === "string" ? token.split(".") : [];
  const expires = Number(expiresText);
  if (!signature || !Number.isFinite(expires) || expires < Date.now()) {
    return false;
  }

  const expected = Buffer.from(signInvite(memorial.id, expires));
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

export const acceptOrganiserInvite = async (
  memorial: Memorial,
  viewer: Viewer,
  token: unknown,
): Promise<ServiceResult> => {
  if (!viewer.account) {
    return { error: "forbidden", ok: false };
  }

  if (!isValidOrganiserInvite(memorial, token)) {
    return { error: "invalid", ok: false };
  }

  await getDb()
    .insert(organisers)
    .values({ memorialId: memorial.id, qfSub: viewer.account, role: "co" })
    .onConflictDoNothing();
  return { ok: true };
};

// ---- Sadaqah jariyah link ----

const LAUNCHGOOD_ORIGIN = "https://www.launchgood.com";

/** The path of a LaunchGood campaign address, or null for anything else. */
export const launchGoodPath = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null;
  }

  try {
    const url = new URL(value.trim());
    const isLaunchGood = url.protocol === "https:" && /^(www\.)?launchgood\.com$/.test(url.hostname);
    return isLaunchGood && /^\/[\w\-/.~%]{2,200}$/.test(url.pathname) ? url.pathname : null;
  } catch {
    return null;
  }
};

/** Attaches a campaign the family already runs. Nothing is created on LaunchGood. */
export const setSadaqahLink = async (
  memorial: Memorial,
  viewer: Viewer,
  value: unknown,
): Promise<ServiceResult> => {
  if (!viewer.isOrganiser) {
    return { error: "forbidden", ok: false };
  }

  const cleared = typeof value !== "string" || !value.trim();
  const path = cleared ? null : launchGoodPath(value);
  if (!cleared && !path) {
    return { error: "invalid", ok: false };
  }

  await getDb().update(memorials).set({ launchgoodCampaignId: path }).where(eq(memorials.id, memorial.id));
  await notifyMemorial(memorial.id);
  return { ok: true };
};

export const listMemorialsFor = async (sub: string) =>
  getDb()
    .select({
      nameLatin: memorials.nameLatin,
      passedOn: memorials.passedOn,
      slug: memorials.slug,
      status: memorials.status,
    })
    .from(memorials)
    .innerJoin(organisers, eq(organisers.memorialId, memorials.id))
    .where(eq(organisers.qfSub, sub))
    .orderBy(desc(memorials.createdAt))
    .limit(50);
