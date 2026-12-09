import { describe, expect, it } from "vitest";

import {
  JUZ_RANGES,
  compareVerseKeys,
  isValidPartNo,
  isVerseInRange,
  isVerseKey,
  juzOfPart,
  partCount,
} from "@/lib/qf/structure";

describe("structure", () => {
  it("covers the mushaf with thirty juz that follow one another", () => {
    expect(JUZ_RANGES).toHaveLength(30);
    expect(JUZ_RANGES[0][0]).toBe("1:1");
    expect(JUZ_RANGES[29][1]).toBe("114:6");
    for (let index = 1; index < JUZ_RANGES.length; index += 1) {
      expect(compareVerseKeys(JUZ_RANGES[index][0], JUZ_RANGES[index - 1][1])).toBeGreaterThan(0);
    }
  });

  it("counts parts by unit", () => {
    expect(partCount("juz")).toBe(30);
    expect(partCount("hizb")).toBe(60);
    expect(isValidPartNo("juz", 30)).toBe(true);
    expect(isValidPartNo("juz", 31)).toBe(false);
    expect(isValidPartNo("hizb", 60)).toBe(true);
    expect(isValidPartNo("juz", 1.5)).toBe(false);
    expect(isValidPartNo("juz", 0)).toBe(false);
  });

  it("maps a hizb to its juz", () => {
    expect(juzOfPart("hizb", 1)).toBe(1);
    expect(juzOfPart("hizb", 2)).toBe(1);
    expect(juzOfPart("hizb", 3)).toBe(2);
    expect(juzOfPart("juz", 7)).toBe(7);
  });

  it("orders verse keys by surah, then ayah", () => {
    expect(compareVerseKeys("2:9", "2:10")).toBeLessThan(0);
    expect(compareVerseKeys("10:1", "9:129")).toBeGreaterThan(0);
    expect(compareVerseKeys("2:255", "2:255")).toBe(0);
  });

  it("checks a verse against a range that spans surahs", () => {
    expect(isVerseInRange("3:1", "2:253", "3:92")).toBe(true);
    expect(isVerseInRange("2:252", "2:253", "3:92")).toBe(false);
    expect(isVerseInRange("3:93", "2:253", "3:92")).toBe(false);
  });

  it("accepts only well-formed verse keys", () => {
    expect(isVerseKey("2:255")).toBe(true);
    expect(isVerseKey("2:")).toBe(false);
    expect(isVerseKey("abc")).toBe(false);
    expect(isVerseKey("2:255; drop table")).toBe(false);
  });
});
