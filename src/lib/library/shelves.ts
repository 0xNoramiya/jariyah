/**
 * The shelves of the Qaf library this app looks on. A shelf is a genre of
 * book: it says what kind of book a passage is from, never what the passage
 * says. Shared by the server and the browser.
 */
export const SHELVES = [
  "hanafi-fiqh",
  "maliki-fiqh",
  "shafii-fiqh",
  "hanbali-fiqh",
  "hadith-collections",
  "hadith-commentary",
  "quran-commentary",
  "spirituality-etiquette-and-remembrances",
] as const;

export type Shelf = (typeof SHELVES)[number];

export const isShelf = (value: unknown): value is Shelf =>
  typeof value === "string" && (SHELVES as readonly string[]).includes(value);

/** The message key of a shelf's name: `library.shelf.<key>`. */
export const shelfKey = (shelf: Shelf): string => shelf.replace(/-/g, "_");

/** A passage as the page shows it. Every word of `text` is the library's. */
export interface LibraryPassage {
  /** The ready citation line: book, author, volume and page. */
  citation: string;
  id: string;
  /** The printed page, in the Turath reader. */
  printUrl: string;
  shelf: Shelf;
  text: string;
  /** The passage on Qaf, with its footnotes and the pages around it. */
  url: string;
}

/** What a lookup settles on: passage IDs and the shelf each was found on. Never text. */
export interface PassageRef {
  id: string;
  shelf: Shelf;
}

export type LookupStatus = "found" | "nothing_found" | "out_of_scope";

export const MAX_QUESTION_LENGTH = 300;
export const MAX_PASSAGES = 8;
