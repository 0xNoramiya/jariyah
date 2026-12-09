import type { Locale } from "@/lib/constants";
import type { PartUnit } from "@/lib/qf/structure";
import type { RamadanPlan } from "@/lib/ramadan";

// Shapes sent to the browser. No reader names appear in the public state.

export type PartStatus = "claimed" | "done" | "open";
export type ReminderKind = "anniversary" | "day100" | "day40" | "day7";

export interface StatePart {
  /** Only set for the viewer's own claimed part. */
  expiresAt: string | null;
  mine: boolean;
  no: number;
  status: PartStatus;
  verseFrom: string;
  verseTo: string;
}

export interface MemorialState {
  counts: {
    claimed: number;
    done: number;
    duas: number;
    khatamsDone: number;
    listens: number;
    open: number;
    readers: number;
    /** Readers with their part open in the last few minutes. A number only, never who. */
    readingNow: number;
    total: number;
  };
  khatam: {
    claimHours: number;
    completedAt: string | null;
    round: number;
    targetCount: number;
    unit: PartUnit;
  };
  locale: Locale;
  nameArabic: string | null;
  nameLatin: string;
  notes: { body: string; id: string }[];
  parts: StatePart[];
  passedOn: string;
  /** Set when the family is completing this khatam over the nights of Ramadan. */
  ramadan: RamadanPlan | null;
  remembrance: string | null;
  /** A LaunchGood campaign the family attached, or null. */
  sadaqahUrl: string | null;
  slug: string;
  status: "closed" | "complete" | "open";
  translationId: number | null;
  viewer: {
    isOrganiser: boolean;
    /** The family member who created the page; co-organisers cannot delete it. */
    isOwner: boolean;
    readerName: string | null;
    signedIn: boolean;
    signedInName: string | null;
  };
}

export interface OrganiserView {
  /** How many people manage this memorial. */
  organisers: number;
  notes: {
    body: string;
    createdAt: string;
    from: string | null;
    id: string;
    status: "approved" | "hidden" | "pending";
  }[];
  parts: {
    doneAt: string | null;
    expiresAt: string | null;
    no: number;
    reader: string | null;
    status: PartStatus;
  }[];
  reminders: { kind: ReminderKind; sendOn: string }[];
}
