import { partCount, type PartUnit } from "@/lib/qf/structure";

/**
 * Ramadan khatams: thirty parts laid over the nights of the month.
 *
 * This file is date arithmetic only. Dates come from the Umm al-Qura
 * calendar, which is calculated; a community that begins by sighting may
 * start a day apart, so the family confirms their own first day of fasting
 * and everything else is counted from that.
 */

export interface RamadanPlan {
  /** The first day of fasting, as the family confirmed it (YYYY-MM-DD). */
  firstFast: string;
  /** The Hijri year, for display. */
  hijriYear: number;
  /** Nights in the month by the calculated calendar. */
  nights: number;
}

export type RamadanMoment =
  /** `daysUntil` is 1 on the day whose evening is the first night. */
  | { daysUntil: number; phase: "before" }
  | { isNight: boolean; lastTen: boolean; night: number; phase: "during" }
  | { phase: "after" };

const DAY = 24 * 60 * 60 * 1000;
const RAMADAN = 9;

/**
 * The hour a new night is taken to begin. The Islamic day turns at sunset,
 * which the app cannot know without asking where the reader is, so it uses
 * one fixed evening hour for everyone.
 */
export const EVENING_HOUR = 18;
const DAWN_HOUR = 5;

/** How far the family may move the first day from the calculated one. */
export const FIRST_FAST_LEEWAY_DAYS = 3;
/** How long before Ramadan the app begins to speak of it. */
export const APPROACH_DAYS = 75;

const isoOf = (date: Date): string => date.toISOString().slice(0, 10);
const noon = (iso: string): Date => new Date(`${iso}T12:00:00Z`);

export const addDays = (iso: string, days: number): string => isoOf(new Date(noon(iso).getTime() + days * DAY));

/** Whole days from one calendar date to another. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((noon(to).getTime() - noon(from).getTime()) / DAY);

const hijriFormat = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
  day: "numeric",
  month: "numeric",
  timeZone: "UTC",
  year: "numeric",
});

export const hijriOf = (iso: string): { day: number; month: number; year: number } => {
  const parts = Object.fromEntries(hijriFormat.formatToParts(noon(iso)).map((part) => [part.type, part.value]));
  return { day: Number(parts.day), month: Number(parts.month), year: Number.parseInt(parts.year ?? "", 10) };
};

/** The calculated Ramadan that contains this date, or the next one to begin after it. */
export const ramadanAround = (iso: string): RamadanPlan => {
  let cursor = iso;
  const today = hijriOf(iso);
  if (today.month === RAMADAN) {
    cursor = addDays(iso, 1 - today.day);
  } else {
    // A Hijri year is 354 or 355 days, so the next first of Ramadan is always within reach.
    for (let step = 0; step < 360; step += 1) {
      const here = hijriOf(cursor);
      if (here.month === RAMADAN && here.day === 1) {
        break;
      }

      cursor = addDays(cursor, 1);
    }
  }

  const { year } = hijriOf(cursor);
  const nights = hijriOf(addDays(cursor, 29)).month === RAMADAN ? 30 : 29;
  return { firstFast: cursor, hijriYear: year, nights };
};

/**
 * The plan for a first day the family chose. It must sit within a few days of
 * a calculated Ramadan; anything else is not a Ramadan and gives null.
 */
export const planFor = (firstFast: string): RamadanPlan | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(firstFast) || Number.isNaN(noon(firstFast).getTime())) {
    return null;
  }

  const calculated = ramadanAround(addDays(firstFast, -FIRST_FAST_LEEWAY_DAYS));
  if (Math.abs(daysBetween(calculated.firstFast, firstFast)) > FIRST_FAST_LEEWAY_DAYS) {
    return null;
  }

  return { ...calculated, firstFast };
};

/**
 * The plan for a first day already stored with a memorial. A stored day is
 * counted from as it stands, so a page never loses its nights; only the demo
 * seed writes one that sits outside a calculated Ramadan.
 */
export const planOfStored = (firstFast: string): RamadanPlan =>
  planFor(firstFast) ?? { firstFast, hijriYear: ramadanAround(firstFast).hijriYear, nights: 30 };

/** What the home page should lead with on a given day. */
export const seasonOf = (todayIso: string): { daysUntil: number; plan: RamadanPlan; season: "approach" | "none" | "ramadan" } => {
  const plan = ramadanAround(todayIso);
  const daysUntil = daysBetween(todayIso, plan.firstFast);
  return { daysUntil, plan, season: daysUntil <= 0 ? "ramadan" : daysUntil <= APPROACH_DAYS ? "approach" : "none" };
};

const wallClock = (now: Date, timeZone: string): { date: string; hour: number } => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      month: "2-digit",
      timeZone,
      year: "numeric",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24 };
};

/**
 * Where a moment falls in the family's Ramadan. A night belongs to the day of
 * fasting that follows it, so from the evening hour onward the count has
 * already moved on.
 */
export const momentOf = (plan: Pick<RamadanPlan, "firstFast" | "nights">, now: Date, timeZone: string): RamadanMoment => {
  const { date, hour } = wallClock(now, timeZone);
  const islamicDay = hour >= EVENING_HOUR ? addDays(date, 1) : date;
  const night = daysBetween(plan.firstFast, islamicDay) + 1;

  if (night < 1) {
    return { daysUntil: 1 - night, phase: "before" };
  }

  if (night > plan.nights) {
    return { phase: "after" };
  }

  return {
    isNight: hour >= EVENING_HOUR || hour < DAWN_HOUR,
    lastTen: night > plan.nights - 10,
    night,
    phase: "during",
  };
};

/** The parts suggested for a night. The last night carries whatever remains. */
export const partsOfNight = (night: number, nights: number, unit: PartUnit): number[] => {
  const perNight = unit === "hizb" ? 2 : 1;
  const first = (night - 1) * perNight + 1;
  const last = night >= nights ? partCount(unit) : night * perNight;
  return Array.from({ length: Math.max(last - first + 1, 0) }, (_, index) => first + index);
};

export const nightOfPart = (partNo: number, nights: number, unit: PartUnit): number =>
  Math.min(unit === "hizb" ? Math.ceil(partNo / 2) : partNo, nights);

/** The calendar date on whose evening a night begins. */
export const eveningOfNight = (firstFast: string, night: number): string => addDays(firstFast, night - 2);

/**
 * The moment a part's night is safely over everywhere: noon UTC on the day
 * after its day of fasting. A part taken ahead of time is held until then.
 */
export const nightIsOverAt = (firstFast: string, night: number): Date => noon(addDays(firstFast, night));

/**
 * The moon on a night of the month. The Hijri month follows the moon, so the
 * night number is its age in days, near enough to draw.
 */
export const moonOf = (night: number): { lit: number; waxing: boolean } => {
  const SYNODIC = 29.53;
  const age = Math.min(Math.max(night, 0), SYNODIC);
  return { lit: (1 - Math.cos((2 * Math.PI * age) / SYNODIC)) / 2, waxing: age < SYNODIC / 2 };
};
