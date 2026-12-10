import sheets from "@/lib/library/sheets.json";
import { isShelf, type PassageRef } from "@/lib/library/shelves";

/**
 * The questions the library page opens on. For each, the librarian was sent to
 * the shelves once (`pnpm library:research`) and the passage IDs it settled on
 * are kept in sheets.json. Only IDs are kept: the text is fetched from the
 * library when a page is read.
 *
 * `brief` is what the librarian is asked. It is never shown to a reader; the
 * words a reader sees for a topic are in the message files.
 */
export const TOPICS = [
  {
    brief:
      "What did the jurists of each of the four schools write about reciting the Quran for someone who has died, and about giving the reward of a recitation to the dead? The schools are known to differ on this: find where each school's own books state its position, including the position that it does not reach the dead.",
    key: "reading",
    slug: "reading-for-someone-who-has-died",
  },
  {
    brief:
      "What did the scholars write about supplication (dua) and asking forgiveness for a Muslim who has died, and whether it benefits them? Look in hadith commentary, the books of remembrance, and the schools' fiqh books.",
    key: "dua",
    slug: "supplication-for-those-who-have-died",
  },
  {
    brief:
      "What did the scholars write about people gathering to recite the Quran together or in turns, and about gathering and supplicating when a complete reading of the Quran (khatm) is finished? Look for the etiquette of completing the Quran and the supplication at its completion.",
    key: "together",
    slug: "completing-the-quran-together",
  },
  {
    brief:
      "What did the scholars write about listening to the recitation of the Quran: its merit, and the listener's share alongside the reciter? Include commentary on the verse commanding listening when the Quran is recited (al-A'raf 204).",
    key: "listening",
    slug: "listening-to-the-quran",
  },
  {
    brief:
      "Find the hadith that a person's deeds come to an end at death except for three (ongoing charity, knowledge that is benefited from, and a righteous child who supplicates for them) in the hadith collections, and what the commentators wrote in explaining it.",
    key: "continues",
    slug: "what-continues-after-death",
  },
  {
    brief:
      "What did the scholars write about patience when a loved one dies, and about consoling the bereaved? Include the hadith that patience is at the first shock, with its commentary, and commentary on the verses about those who say 'to Allah we belong and to Him we return' (al-Baqarah 155-157).",
    key: "patience",
    slug: "patience-in-loss",
  },
] as const;

export type Topic = (typeof TOPICS)[number];
export type TopicKey = Topic["key"];

export const getTopic = (slug: string): Topic | null => TOPICS.find((topic) => topic.slug === slug) ?? null;

interface Sheet {
  /** The day the librarian last searched for this topic. */
  foundOn: string;
  passages: PassageRef[];
}

/** The passages kept for a topic. Empty until the librarian has been sent for it. */
export const sheetFor = (topic: Topic): Sheet => {
  const sheet = (sheets as Record<string, { foundOn?: unknown; passages?: unknown } | undefined>)[topic.key];
  const passages = Array.isArray(sheet?.passages)
    ? sheet.passages.filter(
        (item): item is PassageRef =>
          Boolean(item) && typeof (item as PassageRef).id === "string" && isShelf((item as PassageRef).shelf),
      )
    : [];

  return { foundOn: typeof sheet?.foundOn === "string" ? sheet.foundOn : "", passages };
};
