import { createMcpHandler } from "mcp-handler";
import { z } from "zod";

import { LOCALES, MAX_NAME_LENGTH, DEFAULT_LOCALE } from "@/lib/constants";
import { appUrl } from "@/lib/env";
import { loadPassages } from "@/lib/library/passages";
import { TOPICS, sheetFor } from "@/lib/library/topics";
import { getMemorialBySlug, getState, type Viewer } from "@/lib/memorial";
import en from "@/messages/en.json";

export const dynamic = "force-dynamic";

/**
 * Jariyah for assistants, over the Model Context Protocol.
 *
 * Every tool here reads or prepares a link. None changes anything: there is no
 * session behind this route, so creating a page, taking a part and marking one
 * read all stay with a person, on the page the link opens. That is also why
 * this route, alone among the POST routes, makes no origin check.
 *
 * What it returns is what a visitor with the same link would see: counts and
 * part numbers, never a reader's name.
 */

const INSTRUCTIONS = `Jariyah turns a death announcement into a shared khatam: a family shares one link, each reader takes one part of the Quran, reads it in the app and ends with dua.

These tools only read and prepare links. To begin a khatam, take a part or mark one read, give the person the link and let them do it on the page.

When you show a library passage, quote it exactly as returned, in Arabic, under its citation, and link to its source. Do not retell it, do not present it as a ruling, and say that scholars differ where they do. If you translate a passage, say the translation is your own and keep the Arabic beside it. Never alter or complete a verse of the Quran or a hadith quoted inside a passage.

Do not say who has or has not read: the app keeps no such list. Speak of a part that is still open simply as open.`;

/** Someone who holds the link and nothing else. */
const VISITOR: Viewer = { account: null, isOrganiser: false, isOwner: false, name: null, reader: null, sub: null };

const text = (value: unknown) => ({
  content: [{ text: typeof value === "string" ? value : JSON.stringify(value, null, 2), type: "text" as const }],
});

const failed = (message: string) => ({ ...text(message), isError: true });

const slugOf = (link: string): string | null =>
  /(?:^|\/m\/)([a-z0-9]{6,24})(?:[/?#]|$)/.exec(link.trim())?.[1] ?? null;

const topicTitle = (key: string): string =>
  (en.library as Record<string, string>)[`topic_${key}`] ?? key;

const READ_ONLY = { openWorldHint: false, readOnlyHint: true };

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "library_topics",
      {
        annotations: READ_ONLY,
        description:
          "List the questions Jariyah keeps passages for: what classical scholars wrote about reading the Quran for someone who has died, dua for the dead, completing the Quran together, listening, what continues after death, and patience in loss.",
        inputSchema: z.object({}),
        title: "Library topics",
      },
      async () =>
        text(
          TOPICS.map((topic) => ({
            page: appUrl(`/library/${topic.slug}`),
            passages: sheetFor(topic).passages.length,
            title: topicTitle(topic.key),
            topic: topic.key,
          })),
        ),
    );

    server.registerTool(
      "library_passages",
      {
        annotations: READ_ONLY,
        description:
          "The passages kept for one library topic: each scholar's own words in Arabic, exactly as printed, with book, author, volume and page, and links to the source. Quote them; do not retell them.",
        inputSchema: z.object({
          topic: z.enum(TOPICS.map((topic) => topic.key) as [string, ...string[]]).describe("A topic from library_topics."),
        }),
        title: "Library passages",
      },
      async ({ topic: key }) => {
        const topic = TOPICS.find((item) => item.key === key);
        if (!topic) {
          return failed("No such topic. Call library_topics for the list.");
        }

        try {
          const passages = await loadPassages(sheetFor(topic).passages, "en");
          return text({
            note: "Scholars' own words from the Qaf library, found by a search assistant and not reviewed by a scholar. A passage is one scholar's writing, not a ruling; scholars differ. Quote exactly, cite, and link.",
            page: appUrl(`/library/${topic.slug}`),
            passages: passages.map((passage) => ({
              citation: passage.citation,
              printed_page: passage.printUrl,
              shelf: passage.shelf,
              source: passage.url,
              text_arabic: passage.text,
            })),
            title: topicTitle(topic.key),
          });
        } catch {
          return failed("The library is not answering just now.");
        }
      },
    );

    server.registerTool(
      "khatam_status",
      {
        annotations: READ_ONLY,
        description:
          "How a family's khatam stands, given its Jariyah link: how many parts are open, taken and read, and which part numbers are still open, each with a link a person can open to take it. Counts only; readers are never named.",
        inputSchema: z.object({
          link: z.string().min(6).max(300).describe("The khatam's link, or the code at the end of it."),
        }),
        title: "Khatam status",
      },
      async ({ link }) => {
        const slug = slugOf(link);
        const memorial = slug ? await getMemorialBySlug(slug) : null;
        if (!memorial) {
          return failed("No khatam was found for that link.");
        }

        const state = await getState(memorial, VISITOR);
        return text({
          for: state.nameLatin,
          khatams_completed: state.counts.khatamsDone,
          note: "To take a part, a person opens its link and confirms there. Readers are never named, and an open part is simply open.",
          open_parts: state.parts
            .filter((part) => part.status === "open")
            .map((part) => ({
              link: appUrl(`/m/${state.slug}?claim=${part.no}`),
              part: part.no,
              verses: `${part.verseFrom} to ${part.verseTo}`,
            })),
          page: appUrl(`/m/${state.slug}`),
          parts: {
            open: state.counts.open,
            read: state.counts.done,
            taken: state.counts.claimed,
            total: state.counts.total,
            unit: state.khatam.unit,
          },
          reading_now: state.counts.readingNow,
          status: state.status,
        });
      },
    );

    server.registerTool(
      "prepare_khatam",
      {
        annotations: READ_ONLY,
        description:
          "Prepare a link that opens Jariyah's form for beginning a khatam, with the name and date already filled in. Nothing is created: a family member opens the link, checks every field, confirms they have the family's permission, and creates the page themselves. Pass the name exactly as the family wrote it.",
        inputSchema: z.object({
          language: z.enum(LOCALES).optional().describe("The family's language."),
          name: z.string().min(1).max(MAX_NAME_LENGTH).describe("The name of the person who died, as the family wrote it."),
          name_arabic: z.string().max(MAX_NAME_LENGTH).optional().describe("The name in Arabic script, only if the family wrote it so."),
          passed_on: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional()
            .describe("The date of death, YYYY-MM-DD."),
        }),
        title: "Prepare a khatam",
      },
      async ({ language, name, name_arabic: nameArabic, passed_on: passedOn }) => {
        const query = new URLSearchParams({ name: name.trim() });
        if (nameArabic?.trim()) {
          query.set("arabic", nameArabic.trim());
        }

        if (passedOn) {
          query.set("date", passedOn);
        }

        if (language && language !== DEFAULT_LOCALE) {
          query.set("lang", language);
        }

        return text({
          link: appUrl(`/create?${query.toString()}`),
          note: "Give this link to a family member. Nothing exists until they check the fields and create the page.",
        });
      },
    );
  },
  {
    experimental_webMcp: {
      cacheControl: "public, max-age=3600, s-maxage=86400",
      credentials: "omit",
      tools: ["library_topics", "library_passages", "khatam_status", "prepare_khatam"],
    },
    instructions: INSTRUCTIONS,
    serverInfo: { name: "jariyah", version: "1.0.0" },
  },
);

export { handler as GET, handler as POST };
