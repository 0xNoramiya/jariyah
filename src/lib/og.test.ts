import { describe, expect, it, vi } from "vitest";

vi.mock("next/og", () => ({ ImageResponse: class {} }));

import type { PartStatus } from "@/lib/memorial-types";
import { foldToJuz } from "@/lib/og";

const parts = (statuses: PartStatus[]) => statuses.map((status, index) => ({ no: index + 1, status }));

describe("foldToJuz", () => {
  it("passes thirty juz through", () => {
    const statuses: PartStatus[] = Array(30).fill("open");
    statuses[4] = "done";
    expect(foldToJuz(parts(statuses))).toEqual(statuses);
  });

  it("shows a juz as finished only when both halves are", () => {
    const statuses: PartStatus[] = Array(60).fill("open");
    statuses[0] = "done";
    statuses[1] = "done";
    statuses[2] = "done";
    statuses[5] = "claimed";
    const folded = foldToJuz(parts(statuses));

    expect(folded).toHaveLength(30);
    expect(folded.slice(0, 4)).toEqual(["done", "claimed", "claimed", "open"]);
  });
});
