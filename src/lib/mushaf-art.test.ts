import { describe, expect, it } from "vitest";

import { lineOfPart, MUSHAF_H, MUSHAF_LINES, MUSHAF_MARK, MUSHAF_PITCH, MUSHAF_W } from "@/lib/mushaf-art";

// The blank paper inside each page's frame, as measured on the painting (in drawing units).
const BLANK = {
  bottom: 864,
  left: { from: 100, to: 493 },
  right: { from: 587, to: 981 },
  top: 74,
};

const extent = (line: ReturnType<typeof lineOfPart>) => {
  const starts = [line.seal.cx - line.seal.r, ...line.words.map((word) => word.x), ...line.marks.map((cx) => cx - MUSHAF_MARK / 2)];
  const ends = [line.seal.cx + line.seal.r, ...line.words.map((word) => word.x + word.width), ...line.marks.map((cx) => cx + MUSHAF_MARK / 2)];
  return { from: Math.min(...starts), to: Math.max(...ends) };
};

describe("lineOfPart", () => {
  it("keeps every line on the blank paper of its page", () => {
    for (const unit of ["juz", "hizb"] as const) {
      const total = unit === "juz" ? 30 : 60;
      for (let no = 1; no <= total; no += 1) {
        const line = lineOfPart(no, unit);
        const juz = unit === "juz" ? no : Math.ceil(no / 2);
        const page = juz <= MUSHAF_LINES ? BLANK.right : BLANK.left;
        const { from, to } = extent(line);

        expect(from, `${unit} ${no} starts on the paper`).toBeGreaterThanOrEqual(page.from);
        expect(to, `${unit} ${no} ends on the paper`).toBeLessThanOrEqual(page.to);
        expect(line.cy - MUSHAF_PITCH / 2).toBeGreaterThanOrEqual(BLANK.top);
        expect(line.cy + MUSHAF_PITCH / 2).toBeLessThanOrEqual(BLANK.bottom);
        expect(to).toBeLessThanOrEqual(MUSHAF_W);
        expect(line.cy).toBeLessThan(MUSHAF_H);
      }
    }
  });

  it("opens on the right page, as an Arabic book does, and runs down each page", () => {
    expect(lineOfPart(1, "juz").x).toBeGreaterThan(lineOfPart(16, "juz").x);
    expect(lineOfPart(1, "juz").cy).toBe(lineOfPart(16, "juz").cy);
    expect(lineOfPart(15, "juz").cy).toBeGreaterThan(lineOfPart(1, "juz").cy);
    expect(lineOfPart(2, "juz").cy - lineOfPart(1, "juz").cy).toBeCloseTo(MUSHAF_PITCH, 1);
  });

  it("sets the two halves of a juz side by side, the first on the right, without touching", () => {
    for (let juz = 1; juz <= 30; juz += 1) {
      const first = lineOfPart(juz * 2 - 1, "hizb");
      const second = lineOfPart(juz * 2, "hizb");

      expect(first.cy).toBe(second.cy);
      expect(extent(first).from).toBeGreaterThan(extent(second).to);
    }
  });

  it("never lets words, rings and the closing marker overlap", () => {
    for (let no = 1; no <= 30; no += 1) {
      const line = lineOfPart(no, "juz");
      const spans = [
        { from: line.seal.cx - line.seal.r, to: line.seal.cx + line.seal.r },
        ...line.words.map((word) => ({ from: word.x, to: word.x + word.width })),
        ...line.marks.map((cx) => ({ from: cx - MUSHAF_MARK / 2, to: cx + MUSHAF_MARK / 2 })),
      ].sort((a, b) => a.from - b.from);

      for (let index = 1; index < spans.length; index += 1) {
        expect(spans[index].from, `juz ${no}`).toBeGreaterThan(spans[index - 1].to);
      }
      expect(Math.min(...line.words.map((word) => word.width))).toBeGreaterThan(4);
    }
  });

  it("draws a line the same way every time, and differently from its neighbours", () => {
    expect(lineOfPart(7, "juz")).toEqual(lineOfPart(7, "juz"));
    expect(lineOfPart(7, "juz").words.map((word) => word.width)).not.toEqual(lineOfPart(8, "juz").words.map((word) => word.width));
  });

  it("keeps the start of the line clear when asked", () => {
    const plain = lineOfPart(12, "juz");
    const led = lineOfPart(12, "juz", 34);

    expect(extent(led).to).toBeLessThanOrEqual(plain.x + plain.width - 34);
    expect(led.seal).toEqual(plain.seal);
  });
});
