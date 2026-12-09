import { describe, expect, it } from "vitest";

import {
  eveningOfNight,
  momentOf,
  moonOf,
  nightIsOverAt,
  nightOfPart,
  partsOfNight,
  planFor,
  planOfStored,
  ramadanAround,
  seasonOf,
} from "@/lib/ramadan";

// Ramadan 1448 by the Umm al-Qura calendar: 8 February to 8 March 2027, 29 days.
const PLAN = { firstFast: "2027-02-08", hijriYear: 1448, nights: 29 };

describe("ramadanAround", () => {
  it("finds the Ramadan ahead of a date", () => {
    expect(ramadanAround("2026-12-10")).toEqual(PLAN);
  });

  it("stays on the Ramadan a date falls inside", () => {
    expect(ramadanAround("2027-02-08")).toEqual(PLAN);
    expect(ramadanAround("2027-03-08")).toEqual(PLAN);
  });

  it("moves to the next year once the month is over", () => {
    const next = ramadanAround("2027-03-09");
    expect(next.hijriYear).toBe(1449);
    expect(next.firstFast > "2028-01-01").toBe(true);
  });
});

describe("planFor", () => {
  it("accepts a first day a little apart from the calculated one", () => {
    expect(planFor("2027-02-09")).toEqual({ ...PLAN, firstFast: "2027-02-09" });
    expect(planFor("2027-02-07")).toEqual({ ...PLAN, firstFast: "2027-02-07" });
  });

  it("refuses a date that is not near any Ramadan", () => {
    expect(planFor("2027-01-20")).toBeNull();
    expect(planFor("2027-02-20")).toBeNull();
    expect(planFor("not a date")).toBeNull();
  });
});

describe("seasonOf", () => {
  it("speaks of Ramadan in the weeks before it, and during it", () => {
    expect(seasonOf("2026-12-10")).toMatchObject({ daysUntil: 60, season: "approach" });
    expect(seasonOf("2027-02-20").season).toBe("ramadan");
  });

  it("is quiet for the rest of the year", () => {
    expect(seasonOf("2026-09-01").season).toBe("none");
    expect(seasonOf("2027-03-20").season).toBe("none");
  });
});

describe("momentOf", () => {
  const at = (iso: string) => new Date(iso);

  it("counts down to the first night", () => {
    expect(momentOf(PLAN, at("2027-02-05T10:00:00Z"), "UTC")).toEqual({ daysUntil: 3, phase: "before" });
    // The day whose evening is the first night.
    expect(momentOf(PLAN, at("2027-02-07T10:00:00Z"), "UTC")).toEqual({ daysUntil: 1, phase: "before" });
  });

  it("begins the first night on the evening before the first fast", () => {
    expect(momentOf(PLAN, at("2027-02-07T18:30:00Z"), "UTC")).toMatchObject({ isNight: true, night: 1, phase: "during" });
    expect(momentOf(PLAN, at("2027-02-08T12:00:00Z"), "UTC")).toMatchObject({ isNight: false, night: 1 });
  });

  it("moves to the next night in the evening, in the reader's own time zone", () => {
    const instant = at("2027-02-19T12:30:00Z");
    expect(momentOf(PLAN, instant, "UTC")).toMatchObject({ night: 12 });
    // 19:30 in Jakarta: the thirteenth night has begun there.
    expect(momentOf(PLAN, instant, "Asia/Jakarta")).toMatchObject({ isNight: true, night: 13 });
  });

  it("marks the last ten nights", () => {
    expect(momentOf(PLAN, at("2027-02-26T12:00:00Z"), "UTC")).toMatchObject({ lastTen: false, night: 19 });
    expect(momentOf(PLAN, at("2027-02-27T12:00:00Z"), "UTC")).toMatchObject({ lastTen: true, night: 20 });
  });

  it("ends after the last night", () => {
    expect(momentOf(PLAN, at("2027-03-08T12:00:00Z"), "UTC")).toMatchObject({ night: 29, phase: "during" });
    expect(momentOf(PLAN, at("2027-03-08T19:00:00Z"), "UTC")).toEqual({ phase: "after" });
  });
});

describe("parts and nights", () => {
  it("gives one juz to a night, and the rest to the last night", () => {
    expect(partsOfNight(1, 29, "juz")).toEqual([1]);
    expect(partsOfNight(12, 29, "juz")).toEqual([12]);
    expect(partsOfNight(29, 29, "juz")).toEqual([29, 30]);
    expect(partsOfNight(30, 30, "juz")).toEqual([30]);
  });

  it("gives two hizb to a night", () => {
    expect(partsOfNight(3, 30, "hizb")).toEqual([5, 6]);
    expect(partsOfNight(29, 29, "hizb")).toEqual([57, 58, 59, 60]);
  });

  it("finds a part's night", () => {
    expect(nightOfPart(12, 29, "juz")).toBe(12);
    expect(nightOfPart(30, 29, "juz")).toBe(29);
    expect(nightOfPart(24, 30, "hizb")).toBe(12);
  });

  it("knows the evening a night begins and when it is safely over", () => {
    expect(eveningOfNight(PLAN.firstFast, 1)).toBe("2027-02-07");
    expect(eveningOfNight(PLAN.firstFast, 12)).toBe("2027-02-18");
    expect(nightIsOverAt(PLAN.firstFast, 12).toISOString()).toBe("2027-02-20T12:00:00.000Z");
  });
});

describe("moonOf", () => {
  it("is a thin crescent at the start, full in the middle and thin again at the end", () => {
    expect(moonOf(1).lit).toBeLessThan(0.05);
    expect(moonOf(1).waxing).toBe(true);
    expect(moonOf(15).lit).toBeGreaterThan(0.97);
    expect(moonOf(27).lit).toBeLessThan(0.1);
    expect(moonOf(27).waxing).toBe(false);
  });
});

describe("planOfStored", () => {
  it("agrees with the plan for a first day the app would accept", () => {
    expect(planOfStored("2027-02-09")).toEqual(planFor("2027-02-09"));
  });

  it("still counts from a stored day that is no Ramadan, as the demo seed writes", () => {
    expect(planFor("2026-11-29")).toBeNull();
    expect(planOfStored("2026-11-29")).toEqual({ firstFast: "2026-11-29", hijriYear: 1448, nights: 30 });
  });
});
