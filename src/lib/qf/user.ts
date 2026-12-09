import "server-only";

import { MUSHAF_ID } from "@/lib/constants";
import { chapterOf, verseOf } from "@/lib/qf/structure";
import { getUserClient } from "@/lib/session";

/**
 * Signed-in User API calls. They run only with a valid Quran ID session and
 * fail soft: the memorial never depends on them.
 */

type RawOp = (request?: unknown) => Promise<unknown>;

const safeTimezone = (value: unknown): string => {
  if (typeof value === "string" && value.length < 64) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return value;
    } catch {
      /* fall through */
    }
  }

  return "UTC";
};

/** Credits a finished part to the reader's own Quran.com activity history. */
export const creditReading = async (input: {
  activeSeconds: number;
  timezone: unknown;
  verseFrom: string;
  verseTo: string;
}): Promise<boolean> => {
  const user = await getUserClient();
  if (!user) {
    return false;
  }

  try {
    const op = user.client.raw.auth.v1.postV1ActivityDays as RawOp;
    await op({
      body: {
        mushafId: MUSHAF_ID,
        ranges: [`${input.verseFrom}-${input.verseTo}`],
        seconds: Math.max(Math.trunc(input.activeSeconds), 60),
        type: "QURAN",
      },
      headers: { "x-timezone": safeTimezone(input.timezone) },
    });
    return true;
  } catch (error) {
    console.error("Activity day credit failed:", (error as Error).message);
    return false;
  }
};

/** Saves the reader's position so they can resume here or on Quran.com. */
export const saveReadingSession = async (verseKey: string): Promise<boolean> => {
  const user = await getUserClient();
  if (!user) {
    return false;
  }

  try {
    await user.client.auth.v1.readingSessions.create({
      chapterNumber: chapterOf(verseKey),
      verseNumber: verseOf(verseKey),
    });
    return true;
  } catch (error) {
    console.error("Reading session save failed:", (error as Error).message);
    return false;
  }
};
