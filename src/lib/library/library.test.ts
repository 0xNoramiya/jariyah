import { beforeEach, describe, expect, it, vi } from "vitest";

// The librarian is tested with a scripted model and a scripted library: no
// network, no key. What matters here is what the server lets through.

const script: { replies: unknown[]; requests: unknown[] } = { replies: [], requests: [] };

vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    beta = {
      messages: {
        create: async (request: unknown) => {
          script.requests.push(request);
          return script.replies.shift();
        },
      },
    };
  },
}));

vi.mock("@/lib/env", () => ({
  getConfig: () => ({ anthropicApiKey: "test", libraryDailyLimit: 20, qafApiKey: "test" }),
}));

const A = "11111111-1111-5111-8111-111111111111";
const B = "22222222-2222-5222-8222-222222222222";
const NEIGHBOUR = "33333333-3333-5333-8333-333333333333";
const INVENTED = "99999999-9999-5999-8999-999999999999";

const passage = (id: string) => ({
  author: { id: 1, name: "Author", nameArabic: "" },
  book: { id: "book", title: "Book", titleArabic: "" },
  id,
  text: "passage text",
  title: "Book, Author, vol. 1, p. 1",
  turathUrl: "https://example.org/print",
  url: "https://example.org/passage",
});

const searches: { query: string; shelf: string }[] = [];

vi.mock("@/lib/qaf/client", () => ({
  QafError: class extends Error {},
  readAround: async (id: string) => ({ ...passage(id), after: [passage(NEIGHBOUR)], before: [] }),
  searchShelf: async (query: string, shelf: string) => {
    searches.push({ query, shelf });
    return shelf === "hanafi-fiqh" ? [passage(A)] : [passage(B)];
  },
}));

import { findPassages } from "@/lib/library/agent";
import { copiedFrom, plausibleDate } from "@/lib/library/announcement";
import { SHELVES } from "@/lib/library/shelves";
import { hashQuestion } from "@/lib/library/store";
import { TOPICS, sheetFor } from "@/lib/library/topics";

import sheets from "./sheets.json";

const usage = { cache_creation_input_tokens: 0, cache_read_input_tokens: 0, input_tokens: 1, output_tokens: 1 };
const use = (name: string, input: unknown, id = `call-${Math.random()}`) => ({ id, input, name, type: "tool_use" });
const turn = (...content: unknown[]) => ({ content, stop_reason: "tool_use", usage });

beforeEach(() => {
  script.replies = [];
  script.requests = [];
  searches.length = 0;
});

describe("the librarian", () => {
  it("hands back only passages the library returned in the same run", async () => {
    script.replies = [
      turn(use("search_shelf", { query: "q", shelf: "hanafi-fiqh" }), use("search_shelf", { query: "q", shelf: "maliki-fiqh" })),
      turn(use("submit", { passage_ids: [B, INVENTED, A, B], status: "found" })),
    ];

    const found = await findPassages("a question", "en");
    expect(found.status).toBe("found");
    expect(found.passages).toEqual([
      { id: B, shelf: "maliki-fiqh" },
      { id: A, shelf: "hanafi-fiqh" },
    ]);
    expect(found.usage.searches).toBe(2);
  });

  it("lets a passage read beside a find be selected, on the same shelf", async () => {
    script.replies = [
      turn(use("search_shelf", { query: "q", shelf: "hanafi-fiqh" })),
      turn(use("read_around", { id: A, radius: 1 })),
      turn(use("submit", { passage_ids: [NEIGHBOUR], status: "found" })),
    ];

    expect((await findPassages("a question", "en")).passages).toEqual([{ id: NEIGHBOUR, shelf: "hanafi-fiqh" }]);
  });

  it("says nothing was found when every submitted id is invented", async () => {
    script.replies = [turn(use("submit", { passage_ids: [INVENTED], status: "found" }))];

    const found = await findPassages("a question", "en");
    expect(found).toMatchObject({ passages: [], status: "nothing_found" });
  });

  it("returns no passages for a question outside its scope", async () => {
    script.replies = [turn(use("submit", { passage_ids: [A], status: "out_of_scope" }))];

    expect(await findPassages("write me a poem", "en")).toMatchObject({ passages: [], status: "out_of_scope" });
    expect(searches).toHaveLength(0);
  });

  it("stops searching at its budget", async () => {
    script.replies = [
      turn(
        use("search_shelf", { query: "one", shelf: "hanafi-fiqh" }),
        use("search_shelf", { query: "two", shelf: "maliki-fiqh" }),
        use("search_shelf", { query: "three", shelf: "shafii-fiqh" }),
      ),
      turn(use("submit", { passage_ids: [A], status: "found" })),
    ];

    const found = await findPassages("a question", "en", { maxSearches: 2 });
    expect(searches).toHaveLength(2);
    expect(found.usage.searches).toBe(2);
  });

  it("takes text without a submission as nothing found", async () => {
    const said = { content: [{ text: "Here is my own answer.", type: "text" }], stop_reason: "end_turn", usage };
    script.replies = [said, said];

    expect(await findPassages("a question", "en")).toMatchObject({ passages: [], status: "nothing_found" });
  });

  it("refuses a read of an id the library never returned", async () => {
    script.replies = [
      turn(use("read_around", { id: INVENTED, radius: 1 }, "read-1")),
      turn(use("submit", { passage_ids: [], status: "nothing_found" })),
    ];

    await findPassages("a question", "en");
    const second = script.requests[1] as { messages: { content: { is_error?: boolean; tool_use_id: string }[] }[] };
    const result = second.messages.at(-1)?.content[0];
    expect(result).toMatchObject({ is_error: true, tool_use_id: "read-1" });
  });
});

describe("the kept passages", () => {
  it("holds a sheet of passage ids for every topic", () => {
    for (const topic of TOPICS) {
      const { passages } = sheetFor(topic);
      expect(passages.length, topic.key).toBeGreaterThan(0);
      for (const ref of passages) {
        expect(ref.id, topic.key).toMatch(/^[0-9a-f-]{36}$/);
        expect(SHELVES, topic.key).toContain(ref.shelf);
      }
    }
  });

  it("stores ids only: no passage text in the repository", () => {
    expect(JSON.stringify(sheets)).not.toMatch(/[؀-ۿ]/);
    for (const sheet of Object.values(sheets as Record<string, { passages: object[] }>)) {
      for (const ref of sheet.passages) {
        expect(Object.keys(ref).sort()).toEqual(["id", "shelf"]);
      }
    }
  });
});

describe("a pasted announcement", () => {
  const source = "Innalillahi. Telah berpulang Ibu Hajjah Siti Aminah binti Ahmad pada hari Senin.";

  it("keeps a name only when its words are in the announcement", () => {
    expect(copiedFrom("Hajjah Siti Aminah", source)).toBe("Hajjah Siti Aminah");
    expect(copiedFrom("  hajjah   siti aminah ", source)).toBe("hajjah siti aminah");
    expect(copiedFrom("Siti Fatimah", source)).toBeNull();
    expect(copiedFrom("", source)).toBeNull();
    expect(copiedFrom(null, source)).toBeNull();
    expect(copiedFrom("Siti ".repeat(40), source)).toBeNull();
  });

  it("keeps a date only when it is a real day, not ahead and not long ago", () => {
    expect(plausibleDate("2026-12-08", "2026-12-10")).toBe("2026-12-08");
    expect(plausibleDate("2026-12-11", "2026-12-10")).toBe("2026-12-11");
    expect(plausibleDate("2026-12-13", "2026-12-10")).toBeNull();
    expect(plausibleDate("2026-02-30", "2026-12-10")).toBeNull();
    expect(plausibleDate("1447-06-01", "2026-12-10")).toBeNull();
    expect(plausibleDate("8 December 2026", "2026-12-10")).toBeNull();
    expect(plausibleDate(null, "2026-12-10")).toBeNull();
  });
});

describe("a kept question", () => {
  it("is stored under a hash that does not depend on case or spacing", () => {
    expect(hashQuestion("  May I read   for my father? ")).toBe(hashQuestion("may i read for my father?"));
    expect(hashQuestion("May I read for my father?")).not.toBe(hashQuestion("May I read for my mother?"));
    expect(hashQuestion("May I read for my father?")).toMatch(/^[0-9a-f]{64}$/);
  });
});
