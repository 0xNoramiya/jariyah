import { NextRequest } from "next/server";

import { DEFAULT_LOCALE, isLocale } from "@/lib/constants";
import { fail, isSameOrigin, readBody } from "@/lib/http";
import { findPassages, isLookupConfigured, type LookupStep } from "@/lib/library/agent";
import { loadPassages } from "@/lib/library/passages";
import { MAX_QUESTION_LENGTH, type LibraryPassage, type LookupStatus } from "@/lib/library/shelves";
import { hashQuestion, keepLookup, recallLookup, takeAllowance } from "@/lib/library/store";

export const dynamic = "force-dynamic";
// A lookup is several searches and readings: half a minute is usual.
export const maxDuration = 180;

/** One line of the reply. Only fixed kinds and library text: nothing the model wrote. */
export type AskLine =
  | { error: "limit" | "unavailable"; type: "error" }
  | { passages: LibraryPassage[]; status: LookupStatus; type: "result" }
  | { step: LookupStep; type: "step" };

/**
 * Looks a question up in the library. The reply is a stream of lines: the
 * steps as they happen, then the passages. A question asked before is answered
 * from the IDs kept for it, without asking the model again.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return fail("forbidden");
  }

  if (!isLookupConfigured()) {
    return fail("unavailable");
  }

  const body = await readBody(request);
  const question = typeof body.question === "string" ? body.question.replace(/\s+/g, " ").trim() : "";
  if (question.length < 8 || question.length > MAX_QUESTION_LENGTH) {
    return fail("invalid");
  }

  const locale = isLocale(body.locale) ? body.locale : DEFAULT_LOCALE;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (line: AskLine) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
        } catch {
          /* The reader has left. */
        }
      };

      try {
        const hash = hashQuestion(question);
        let found = await recallLookup(hash);

        if (!found) {
          if (!(await takeAllowance("lookup"))) {
            send({ error: "limit", type: "error" });
            return;
          }

          const { passages, status, usage } = await findPassages(question, locale, {
            onStep: (step) => send({ step, type: "step" }),
            signal: request.signal,
          });
          // What a lookup cost, for the bill: counts only, never the question.
          console.info("library lookup:", JSON.stringify({ status, ...usage }));
          found = { passages, status };
          await keepLookup(hash, found);
        }

        send({
          passages: found.status === "found" ? await loadPassages(found.passages, locale) : [],
          status: found.status,
          type: "result",
        });
      } catch (error) {
        console.error("library lookup failed:", error instanceof Error ? error.message : "unknown");
        send({ error: "unavailable", type: "error" });
      } finally {
        try {
          controller.close();
        } catch {
          /* Already closed. */
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}
