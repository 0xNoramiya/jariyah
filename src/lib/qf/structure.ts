/**
 * Structural facts about how the Quran is divided, used to validate input and
 * as a fallback when the Content API environment is incomplete (pre-live holds
 * only Surahs 1 and 2). This is numbering only: no Quran text lives here.
 */

export type PartUnit = "juz" | "hizb";

export interface PartRange {
  partNo: number;
  verseFrom: string;
  verseTo: string;
}

/** First and last verse of each of the 30 juz. */
export const JUZ_RANGES: readonly (readonly [string, string])[] = [
  ["1:1", "2:141"],
  ["2:142", "2:252"],
  ["2:253", "3:92"],
  ["3:93", "4:23"],
  ["4:24", "4:147"],
  ["4:148", "5:81"],
  ["5:82", "6:110"],
  ["6:111", "7:87"],
  ["7:88", "8:40"],
  ["8:41", "9:92"],
  ["9:93", "11:5"],
  ["11:6", "12:52"],
  ["12:53", "14:52"],
  ["15:1", "16:128"],
  ["17:1", "18:74"],
  ["18:75", "20:135"],
  ["21:1", "22:78"],
  ["23:1", "25:20"],
  ["25:21", "27:55"],
  ["27:56", "29:45"],
  ["29:46", "33:30"],
  ["33:31", "36:27"],
  ["36:28", "39:31"],
  ["39:32", "41:46"],
  ["41:47", "45:37"],
  ["46:1", "51:30"],
  ["51:31", "57:29"],
  ["58:1", "66:12"],
  ["67:1", "77:50"],
  ["78:1", "114:6"],
];

export const partCount = (unit: PartUnit): number => (unit === "hizb" ? 60 : 30);

export const isValidPartNo = (unit: PartUnit, partNo: number): boolean =>
  Number.isInteger(partNo) && partNo >= 1 && partNo <= partCount(unit);

/** The juz a part belongs to (a hizb is half a juz). */
export const juzOfPart = (unit: PartUnit, partNo: number): number =>
  unit === "hizb" ? Math.ceil(partNo / 2) : partNo;

export const chapterOf = (verseKey: string): number =>
  Number.parseInt(verseKey.split(":")[0] ?? "0", 10);

export const verseOf = (verseKey: string): number =>
  Number.parseInt(verseKey.split(":")[1] ?? "0", 10);

export const isVerseKey = (value: unknown): value is string =>
  typeof value === "string" && /^\d{1,3}:\d{1,3}$/.test(value);

/** Orders verse keys by chapter, then verse. */
export const compareVerseKeys = (a: string, b: string): number =>
  chapterOf(a) - chapterOf(b) || verseOf(a) - verseOf(b);

export const isVerseInRange = (
  verseKey: string,
  verseFrom: string,
  verseTo: string,
): boolean =>
  compareVerseKeys(verseKey, verseFrom) >= 0 &&
  compareVerseKeys(verseKey, verseTo) <= 0;
