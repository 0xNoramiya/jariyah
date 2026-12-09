// Shapes sent to the browser. Kept free of server-only imports.

export interface MushafWord {
  /** True for the ayah-end marker glyph. */
  end: boolean;
  /** QCF V2 glyph code, rendered with the page's own font. */
  glyph: string;
  /** Verse key the word belongs to, e.g. "2:255". */
  key: string;
  /** QPC Hafs text shown until the page font has loaded. */
  text: string;
}

export interface MushafLine {
  line: number;
  words: MushafWord[];
}

export interface PageVerse {
  audio: string | null;
  chapter: number;
  hizb: number;
  juz: number;
  key: string;
  number: number;
  translation: string | null;
}

export interface PageData {
  lines: MushafLine[];
  page: number;
  verses: PageVerse[];
}

export interface PartPages {
  available: boolean;
  pageFrom: number;
  pageTo: number;
}

export interface DuaVerse {
  audio: string | null;
  key: string;
  translation: string | null;
  words: (MushafWord & { page: number })[];
}

export interface ChapterName {
  arabic: string;
  id: number;
  simple: string;
  translated: string;
}

export interface TranslationChoice {
  id: number;
  language: string;
  name: string;
}

export interface TafsirNote {
  key: string;
  source: string;
  text: string;
}
