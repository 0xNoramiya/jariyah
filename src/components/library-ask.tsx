"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";

import PassageCard from "@/components/passage-card";
import type { LookupStep } from "@/lib/library/agent";
import { MAX_QUESTION_LENGTH, shelfKey, type LibraryPassage, type LookupStatus } from "@/lib/library/shelves";

type Line =
  | { error: "limit" | "unavailable"; type: "error" }
  | { passages: LibraryPassage[]; status: LookupStatus; type: "result" }
  | { step: LookupStep; type: "step" };

type Outcome =
  | { kind: "message"; text: string }
  | { kind: "passages"; passages: LibraryPassage[] }
  | null;

/**
 * A question for the library. The reply is the passages found and nothing
 * else: every step shown while it looks is one of a few fixed lines.
 */
export default function LibraryAsk() {
  const t = useTranslations("library");
  const locale = useLocale();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const running = useRef<AbortController | null>(null);

  const stepText = (step: LookupStep): string =>
    step.kind === "search"
      ? t("stepSearch", { shelf: t(`shelf_${shelfKey(step.shelf)}`) })
      : step.kind === "read"
        ? t("stepRead")
        : t("stepSelect");

  const take = (line: Line) => {
    if (line.type === "step") {
      setSteps((held) => [...held, stepText(line.step)]);
    } else if (line.type === "error") {
      setOutcome({ kind: "message", text: t(line.error === "limit" ? "errorLimit" : "unavailable") });
    } else if (line.status === "found" && line.passages.length > 0) {
      setOutcome({ kind: "passages", passages: line.passages });
    } else {
      setOutcome({ kind: "message", text: t(line.status === "out_of_scope" ? "resultScope" : "resultNothing") });
    }
  };

  const ask = async () => {
    const asked = question.replace(/\s+/g, " ").trim();
    if (asked.length < 8) {
      setOutcome({ kind: "message", text: t("errorInvalid") });
      return;
    }

    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setBusy(true);
    setSteps([]);
    setOutcome(null);

    try {
      const response = await fetch("/api/library/ask", {
        body: JSON.stringify({ locale, question: asked }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        setOutcome({ kind: "message", text: t(response.status === 400 ? "errorInvalid" : "unavailable") });
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let held = "";
      let settled = false;

      for (;;) {
        const { done, value } = await reader.read();
        held += decoder.decode(value, { stream: !done });
        const lines = held.split("\n");
        held = lines.pop() ?? "";
        for (const line of lines) {
          if (line.trim()) {
            const parsed = JSON.parse(line) as Line;
            settled ||= parsed.type !== "step";
            take(parsed);
          }
        }

        if (done) {
          break;
        }
      }

      if (!settled) {
        setOutcome({ kind: "message", text: t("unavailable") });
      }
    } catch {
      if (!controller.signal.aborted) {
        setOutcome({ kind: "message", text: t("unavailable") });
      }
    } finally {
      if (running.current === controller) {
        setBusy(false);
      }
    }
  };

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) {
            ask();
          }
        }}
      >
        <label className="label" htmlFor="library-question">
          {t("askLabel")}
        </label>
        <textarea
          className="field min-h-[5.5rem] resize-y py-3 leading-relaxed"
          id="library-question"
          maxLength={MAX_QUESTION_LENGTH}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={t("askPlaceholder")}
          rows={2}
          value={question}
        />
        <p className="hint">{t("askPrivacy")}</p>
        <button className="btn-ink mt-4 w-full" disabled={busy} type="submit">
          {busy ? t("askBusy") : t("askButton")}
        </button>
      </form>

      <div aria-live="polite" className="mt-6">
        {busy && steps.length > 0 && (
          <ol className="flex flex-col gap-1.5 text-[0.9rem] text-ink/65">
            {steps.map((step, index) => (
              <li
                className={`flex animate-fade items-baseline gap-2.5 ${index === steps.length - 1 ? "text-ink" : ""}`}
                key={index}
              >
                <span
                  aria-hidden
                  className={`h-1.5 w-1.5 shrink-0 -translate-y-0.5 rounded-full ${
                    index === steps.length - 1 ? "bg-gold" : "bg-rule"
                  }`}
                />
                {step}
              </li>
            ))}
          </ol>
        )}

        {outcome?.kind === "message" && (
          <p className="card px-4 py-3.5 text-[0.95rem] leading-relaxed">{outcome.text}</p>
        )}

        {outcome?.kind === "passages" && (
          <p className="text-[0.9rem] text-ink/70">{t("resultFound", { count: outcome.passages.length })}</p>
        )}
      </div>

      {/* Outside the live region: a screen reader announces the count, not eight passages at once. */}
      {outcome?.kind === "passages" && (
        <div className="mt-4 flex animate-fade flex-col gap-4">
          <p className="text-[0.9rem] leading-relaxed text-ink/70">{t("note2")}</p>
          {outcome.passages.map((passage) => (
            <PassageCard key={passage.id} passage={passage} />
          ))}
        </div>
      )}
    </div>
  );
}
