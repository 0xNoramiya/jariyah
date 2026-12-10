import {
  bigserial,
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Mirrors db/migrations. Quran text, translation and audio are never stored,
// and neither is any passage from the library: only its ID.

const timestamptz = (name: string) =>
  timestamp(name, { mode: "date", withTimezone: true });

export const masjids = pgTable("masjids", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  city: text("city"),
  adminSub: text("admin_sub").notNull(),
});

export const memorials = pgTable("memorials", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameLatin: text("name_latin").notNull(),
  nameArabic: text("name_arabic"),
  passedOn: date("passed_on", { mode: "string" }).notNull(),
  remembrance: text("remembrance"),
  locale: text("locale").notNull().default("id"),
  translationId: integer("translation_id").notNull(),
  photoUrl: text("photo_url"),
  launchgoodCampaignId: text("launchgood_campaign_id"),
  masjidId: uuid("masjid_id").references(() => masjids.id),
  status: text("status").notNull().default("open"),
  /** Set for a Ramadan khatam: the family's first day of fasting. */
  ramadanFirstFast: date("ramadan_first_fast", { mode: "string" }),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const organisers = pgTable(
  "organisers",
  {
    memorialId: uuid("memorial_id")
      .notNull()
      .references(() => memorials.id, { onDelete: "cascade" }),
    qfSub: text("qf_sub").notNull(),
    role: text("role").notNull().default("owner"),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.memorialId, table.qfSub] }),
  }),
);

export const readers = pgTable("readers", {
  id: uuid("id").primaryKey().defaultRandom(),
  memorialId: uuid("memorial_id")
    .notNull()
    .references(() => memorials.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  showNameToFamily: boolean("show_name_to_family").notNull().default(false),
  qfSub: text("qf_sub"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const khatams = pgTable("khatams", {
  id: uuid("id").primaryKey().defaultRandom(),
  memorialId: uuid("memorial_id")
    .notNull()
    .references(() => memorials.id, { onDelete: "cascade" }),
  round: integer("round").notNull().default(1),
  goal: text("goal").notNull().default("khatam"),
  surahId: integer("surah_id"),
  targetCount: integer("target_count").notNull().default(1),
  unit: text("unit").notNull().default("juz"),
  claimHours: integer("claim_hours").notNull().default(72),
  completedAt: timestamptz("completed_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const parts = pgTable("parts", {
  id: uuid("id").primaryKey().defaultRandom(),
  khatamId: uuid("khatam_id")
    .notNull()
    .references(() => khatams.id, { onDelete: "cascade" }),
  partNo: integer("part_no").notNull(),
  verseFrom: text("verse_from").notNull(),
  verseTo: text("verse_to").notNull(),
  status: text("status").notNull().default("open"),
  readerId: uuid("reader_id").references(() => readers.id, {
    onDelete: "set null",
  }),
  claimedAt: timestamptz("claimed_at"),
  expiresAt: timestamptz("expires_at"),
  doneAt: timestamptz("done_at"),
});

export const progress = pgTable(
  "progress",
  {
    partId: uuid("part_id")
      .notNull()
      .references(() => parts.id, { onDelete: "cascade" }),
    readerId: uuid("reader_id")
      .notNull()
      .references(() => readers.id, { onDelete: "cascade" }),
    lastVerse: text("last_verse"),
    lastPage: integer("last_page"),
    activeSeconds: integer("active_seconds").notNull().default(0),
    creditedToQf: boolean("credited_to_qf").notNull().default(false),
    /** When the reader's page last reported in; null once they have left it. */
    seenAt: timestamptz("seen_at"),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.partId, table.readerId] }),
  }),
);

export const duas = pgTable("duas", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  memorialId: uuid("memorial_id")
    .notNull()
    .references(() => memorials.id, { onDelete: "cascade" }),
  readerId: uuid("reader_id").references(() => readers.id, {
    onDelete: "set null",
  }),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const listens = pgTable("listens", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  memorialId: uuid("memorial_id")
    .notNull()
    .references(() => memorials.id, { onDelete: "cascade" }),
  readerId: uuid("reader_id").references(() => readers.id, {
    onDelete: "set null",
  }),
  juz: integer("juz"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const notes = pgTable("notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  memorialId: uuid("memorial_id")
    .notNull()
    .references(() => memorials.id, { onDelete: "cascade" }),
  readerId: uuid("reader_id").references(() => readers.id, {
    onDelete: "set null",
  }),
  body: text("body").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const reminders = pgTable(
  "reminders",
  {
    memorialId: uuid("memorial_id")
      .notNull()
      .references(() => memorials.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    sendOn: date("send_on", { mode: "string" }).notNull(),
    channel: text("channel"),
    sentAt: timestamptz("sent_at"),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.memorialId, table.kind] }),
  }),
);

export const reports = pgTable("reports", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  memorialId: uuid("memorial_id")
    .notNull()
    .references(() => memorials.id, { onDelete: "cascade" }),
  reason: text("reason"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** A library question, kept only as a hash, with the IDs of the passages found for it. */
export const libraryLookups = pgTable("library_lookups", {
  questionHash: text("question_hash").primaryKey(),
  status: text("status").notNull(),
  passages: jsonb("passages").notNull().default([]),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** How many times the model has been asked today. A count only. */
export const libraryUsage = pgTable(
  "library_usage",
  {
    day: date("day", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.day, table.kind] }),
  }),
);

export type Memorial = typeof memorials.$inferSelect;
export type Khatam = typeof khatams.$inferSelect;
export type Part = typeof parts.$inferSelect;
export type Reader = typeof readers.$inferSelect;
export type Note = typeof notes.$inferSelect;
