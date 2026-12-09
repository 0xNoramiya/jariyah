import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

// The card renderer is replaced by one that keeps the element it was given.
const drawn = vi.hoisted(() => ({ element: null as unknown }));
vi.mock("next/og", () => ({
  ImageResponse: class {
    constructor(element: unknown) {
      drawn.element = element;
    }
  },
}));

import type { PartStatus } from "@/lib/memorial-types";
import { foldToJuz, renderCard, renderStatus } from "@/lib/og";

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

describe("renderCard", () => {
  // The renderer throws on a style key that is present but undefined, which a
  // browser would ignore. This walks the whole card for one.
  const check = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(check);
      return;
    }

    if (!node || typeof node !== "object") {
      return;
    }

    const element = node as ReactElement<{ children?: unknown; style?: Record<string, unknown> }>;
    if (typeof element.type === "function") {
      check((element.type as (props: unknown) => unknown)(element.props));
      return;
    }

    for (const [key, value] of Object.entries(element.props.style ?? {})) {
      expect(value, `style.${key}`).toBeDefined();
    }

    check(element.props.children);
  };

  const statuses: PartStatus[] = Array.from({ length: 30 }, (_, index) => (["open", "claimed", "done"] as const)[index % 3]);

  it("gives the renderer no undefined styles, whatever the mix of parts", async () => {
    await renderCard({ eyebrow: "Jariyah", lines: ["a date", "a count"], parts: statuses, title: "A name" });
    expect(drawn.element).toBeTruthy();
    check(drawn.element);
  });

  it("holds to the same rule at night, on every night of the month", async () => {
    for (const night of [1, 7, 15, 22, 30]) {
      drawn.element = null;
      await renderCard({ eyebrow: "Jariyah", lines: ["a line", "a count", "duas"], night, parts: statuses, title: "A name" });
      expect(drawn.element).toBeTruthy();
      check(drawn.element);
    }
  });

  it("holds to it in the status picture too", async () => {
    drawn.element = null;
    await renderStatus({
      address: "example.test/m/abc",
      label: "A night",
      lines: ["a line", "a count", "duas"],
      moonNight: 12,
      parts: statuses,
      title: "A name that is long enough to be set smaller",
    });
    expect(drawn.element).toBeTruthy();
    check(drawn.element);
  });
});
