/**
 * Where the lines sit on the painted mushaf (`public/art/mushaf.webp`), in the
 * drawing's own units. The page and the share images both draw from this, so
 * a line is in the same place on each.
 *
 * A part is one line of a page: a row of plain strokes standing for its words,
 * with a small ring here and there where a verse would end, closed by a round
 * marker that holds the part's number. The strokes are bars of differing
 * length and nothing more. They are never shaped like letters.
 */

export const MUSHAF_W = 1080;
export const MUSHAF_H = 960;
export const MUSHAF_LINES = 15;

// The blank paper inside each page's frame, measured from the painting, less a small margin.
const TEXT_TOP = 95;
const TEXT_HEIGHT = 754;
const PAGE = { left: { width: 365, x: 114 }, right: { width: 366, x: 601 } } as const;

export const MUSHAF_PITCH = TEXT_HEIGHT / MUSHAF_LINES;
/** Width of the small ring that stands where a verse ends. */
export const MUSHAF_MARK = 11;
const MARK = MUSHAF_MARK;

export interface MushafWord {
  width: number;
  x: number;
}

export interface MushafLine {
  /** Vertical middle of the line. */
  cy: number;
  /** Thickness of the strokes. */
  ink: number;
  /** Centres of the small rings between words. */
  marks: number[];
  no: number;
  /** The round marker at the end of the line, on the left as Arabic is read. */
  seal: { cx: number; r: number };
  width: number;
  /** Words from the start of the line (the right) to its end. */
  words: MushafWord[];
  x: number;
}

// Two decimals are plenty, and the server and the browser then write the same numbers.
const round = (value: number) => Math.round(value * 100) / 100;

/** A small repeatable sequence, so that a line looks the same on every render and on every device. */
const sequence = (seed: number) => {
  let state = (seed * 2654435761) % 4294967296;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

/**
 * The line of one part. Thirty parts take a line each: 1 to 15 down the right
 * page, which is read first, and 16 to 30 down the left. Sixty parts share a
 * line in pairs, the first of the pair on the right.
 *
 * `lead` keeps the start of the line clear, for a mark placed there.
 */
export const lineOfPart = (no: number, unit: "hizb" | "juz", lead = 0): MushafLine => {
  const juz = unit === "hizb" ? Math.ceil(no / 2) : no;
  const page = juz <= MUSHAF_LINES ? PAGE.right : PAGE.left;
  const row = (juz - 1) % MUSHAF_LINES;
  const cy = TEXT_TOP + (row + 0.5) * MUSHAF_PITCH;

  const halves = unit === "hizb";
  const between = halves ? 14 : 0;
  const width = halves ? (page.width - between) / 2 : page.width;
  const x = halves && no % 2 === 1 ? page.x + width + between : page.x;

  const r = halves ? 15 : 17;
  const gap = 7;
  const from = x + r * 2 + gap + 3;
  const room = x + width - lead - from;

  const next = sequence(no * (halves ? 131 : 977));
  const count = halves ? 4 + Math.floor(next() * 2) : 8 + Math.floor(next() * 3);
  const weights = Array.from({ length: count }, () => 0.5 + next() * 1.1);
  // A ring follows one or two of the words, never the last.
  const ringed = new Set(
    halves
      ? [1 + Math.floor(next() * (count - 2))]
      : [1 + Math.floor(next() * 3), 5 + Math.floor(next() * (count - 6))],
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const unitWidth = (room - gap * (count - 1) - ringed.size * (MARK + gap)) / total;

  // Laid from the right edge inward, as the line is read.
  const words: MushafWord[] = [];
  const marks: number[] = [];
  let right = x + width - lead;
  weights.forEach((weight, index) => {
    const wordWidth = weight * unitWidth;
    words.push({ width: round(wordWidth), x: round(right - wordWidth) });
    right -= wordWidth + gap;
    if (ringed.has(index)) {
      marks.push(round(right - MARK / 2));
      right -= MARK + gap;
    }
  });

  return { cy: round(cy), ink: 7.5, marks, no, seal: { cx: round(x + r), r }, width: round(width), words, x: round(x) };
};
