"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import ConfirmSheet from "@/components/confirm-sheet";
import LivingMushaf, { type MushafPart } from "@/components/living-mushaf";
import { Divider, Shamsa } from "@/components/ornament";
import Sheet from "@/components/sheet";
import { act, useMemorialState, useTimeZone } from "@/lib/client";
import { localeOf } from "@/lib/constants";
import { formatDateTime, formatGregorian, formatHijri } from "@/lib/dates";
import type { MemorialState, StatePart } from "@/lib/memorial-types";
import { chapterOf } from "@/lib/qf/structure";
import type { ChapterName } from "@/lib/qf/types";

interface Props {
  chapters: Record<number, ChapterName>;
  initial: MemorialState;
}

export default function MemorialView({ chapters, initial }: Props) {
  const t = useTranslations();
  const locale = localeOf(useLocale());
  const format = useFormatter();
  const timeZone = useTimeZone();
  const router = useRouter();
  const search = useSearchParams();
  const { refresh, state } = useMemorialState(initial);

  const [sheet, setSheet] = useState<"closed" | "form" | "pick">("closed");
  const [chosen, setChosen] = useState<number | null>(null);
  const [name, setName] = useState(state.viewer.readerName ?? state.viewer.signedInName ?? "");
  const [showName, setShowName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [reported, setReported] = useState(false);
  const [asking, setAsking] = useState<"giveBack" | "report" | null>(null);

  const unit = state.khatam.unit;
  const partName = (no: number) => t(`units.${unit}`, { n: format.number(no) });
  const mine = state.parts.find((part) => part.mine && part.status === "claimed") ?? null;
  const openParts = state.parts.filter((part) => part.status === "open");
  const isOpen = state.status === "open";
  const complete = state.status === "complete" || Boolean(state.khatam.completedAt);

  // Coming back from Quran ID sign-in with a part in mind reopens its sheet.
  useEffect(() => {
    const wanted = Number(search.get("claim"));
    if (wanted && state.parts.some((part) => part.no === wanted && part.status === "open")) {
      setChosen(wanted);
      setSheet("form");
    }
    // Only on first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const surahName = (verseKey: string) => {
    const id = chapterOf(verseKey);
    return chapters[id]?.simple || t("units.surah", { n: format.number(id) });
  };

  const rangeOf = (part: StatePart) => {
    const from = surahName(part.verseFrom);
    const to = surahName(part.verseTo);
    return from === to ? from : t("claim.range", { from, to });
  };

  const pick = (no: number) => {
    const part = state.parts.find((item) => item.no === no);
    if (!part) {
      return;
    }

    if (part.mine && part.status === "claimed") {
      router.push(`/m/${state.slug}/read/${no}`);
      return;
    }

    if (part.status !== "open" || !isOpen) {
      return;
    }

    setMessage(mine ? t("claim.hasClaim", { part: partName(mine.no) }) : null);
    setChosen(no);
    setSheet("form");
  };

  const claim = async () => {
    if (!chosen || busy) {
      return;
    }

    setBusy(true);
    setMessage(null);
    const result = await act(state.slug, {
      action: "claim",
      displayName: name,
      partNo: chosen,
      showNameToFamily: showName,
    });
    setBusy(false);

    if (result.ok) {
      router.push(`/m/${state.slug}/read/${chosen}`);
      return;
    }

    if (result.error === "taken") {
      setMessage(t("claim.taken"));
      setSheet("pick");
      refresh();
    } else if (result.error === "has_claim" && result.partNo) {
      setMessage(t("claim.hasClaim", { part: partName(result.partNo) }));
      refresh();
    } else {
      setMessage(t("app.error"));
    }
  };

  const giveBack = async () => {
    setAsking(null);
    if (!mine) {
      return;
    }

    await act(state.slug, { action: "release", partNo: mine.no });
    refresh();
  };

  const another = async () => {
    setBusy(true);
    await act(state.slug, { action: "another" });
    setBusy(false);
    refresh();
  };

  const report = async () => {
    setAsking(null);
    await act(state.slug, { action: "report" });
    setReported(true);
  };

  const duration =
    state.khatam.claimHours === 24
      ? t("create.hours24")
      : state.khatam.claimHours === 168
        ? t("create.hours168")
        : t("create.hours72");

  const chosenPart = state.parts.find((part) => part.no === chosen) ?? null;
  const mushafParts: MushafPart[] = state.parts.map((part) => ({
    mine: part.mine && part.status === "claimed",
    no: part.no,
    status: part.status,
  }));

  return (
    <main className="mx-auto w-full max-w-page px-5 pb-4 pt-5">
      <div className="no-print mb-8 flex items-center justify-between text-sm">
        <Link className="font-serif text-base tracking-wide text-ink/70" href="/">
          {t("app.name")}
        </Link>
        <div className="flex items-center gap-1">
          {state.viewer.isOrganiser && (
            <Link className="btn-quiet min-h-[2.75rem]" href={`/m/${state.slug}/manage`}>
              {t("memorial.manage")}
            </Link>
          )}
          <Link className="btn-quiet min-h-[2.75rem]" href={`/m/${state.slug}/share`}>
            {t("memorial.share")}
          </Link>
        </div>
      </div>

      <header className="animate-rise text-center">
        <h1 className="font-serif text-[2rem] leading-[1.15] sm:text-[2.4rem]">{state.nameLatin}</h1>
        {state.nameArabic && (
          <p className="mt-2 font-naskh text-2xl leading-relaxed text-ink/85" dir="rtl" lang="ar">
            {state.nameArabic}
          </p>
        )}
        <p className="mt-3 text-sm text-ink/65">
          {t("memorial.passed", { date: formatGregorian(state.passedOn, locale) })}
          <span aria-hidden className="mx-2 text-ink/25">
            ·
          </span>
          {formatHijri(state.passedOn, locale)}
        </p>
        {state.remembrance && (
          <p className="mx-auto mt-4 max-w-[28ch] font-serif text-lg italic leading-snug text-ink/80">
            {state.remembrance}
          </p>
        )}
        <Divider className="mt-6" />
      </header>

      <section className="mt-8 animate-rise [animation-delay:120ms]">
        {state.khatam.round > 1 && (
          <p className="eyebrow mb-2 text-center">{t("memorial.round", { n: format.number(state.khatam.round) })}</p>
        )}
        <LivingMushaf
          complete={complete}
          label={t("memorial.mushafLabel", {
            claimed: state.counts.claimed,
            done: state.counts.done,
            open: state.counts.open,
            total: state.counts.total,
          })}
          numeral={(n) => format.number(n)}
          onPick={isOpen ? pick : undefined}
          partLabel={(part) =>
            t(
              part.mine
                ? "memorial.partMine"
                : part.status === "done"
                  ? "memorial.partDone"
                  : part.status === "claimed"
                    ? "memorial.partClaimed"
                    : "memorial.partOpen",
              { part: partName(part.no) },
            )
          }
          parts={mushafParts}
          unit={unit}
        />

        <p aria-live="polite" className="mt-5 text-center font-serif text-lg tabular-nums">
          {t("memorial.progress", {
            done: format.number(state.counts.done),
            total: format.number(state.counts.total),
          })}
          <span className="text-ink/65">
            {", "}
            {t("memorial.duas", { count: state.counts.duas })}
            {state.counts.listens > 0 && `, ${t("memorial.listens", { count: state.counts.listens })}`}
          </span>
        </p>

        <ul className="mt-3 flex justify-center gap-5 text-[0.78rem] text-ink/65">
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-5 rounded-[3px] border border-ink/25" />
            {t("memorial.legendOpen")}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="relative h-2.5 w-5 rounded-[3px] border border-ink/25">
              <span className="absolute inset-x-1 top-1/2 h-px bg-sage" />
            </span>
            {t("memorial.legendClaimed")}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="gold-leaf h-2.5 w-5 rounded-[3px]" />
            {t("memorial.legendDone")}
          </li>
        </ul>
      </section>

      {state.status === "closed" && (
        <p className="card mt-8 px-5 py-4 text-center text-sm text-ink/70">{t("memorial.closed")}</p>
      )}

      {complete && state.status !== "closed" && (
        <section className="card mt-20 animate-fade px-6 pb-7 text-center">
          <Shamsa className="mx-auto -mt-14 mb-4 animate-settle [animation-delay:200ms]" size={112} />
          <h2 className="font-serif text-xl">{t("done.title", { name: state.nameLatin })}</h2>
          {state.khatam.completedAt && (
            <p className="mt-2 text-sm text-ink/65">
              {t("memorial.completeOn", { date: formatGregorian(state.khatam.completedAt, locale) })}
              <span aria-hidden className="mx-2 text-ink/25">
                ·
              </span>
              {formatHijri(state.khatam.completedAt, locale)}
            </p>
          )}
          <p className="mt-1 text-sm text-ink/65">{t("memorial.readers", { count: state.counts.readers })}</p>
          <p className="mx-auto mt-4 max-w-[34ch] font-serif text-[1.05rem] leading-relaxed text-ink/85">
            {t("done.body")}
          </p>
          <div className="mt-5 flex flex-col gap-3">
            <Link className="btn-ink" href={`/m/${state.slug}/dua`}>
              {t("memorial.closingDua")}
            </Link>
            {state.viewer.isOrganiser && (
              <button className="btn-line" disabled={busy} onClick={another} type="button">
                {t("memorial.another")}
              </button>
            )}
          </div>
        </section>
      )}

      {mine && isOpen && (
        <section className="card mt-8 animate-fade px-5 py-5">
          <p className="font-serif text-lg">{t("memorial.yourPart", { part: partName(mine.no) })}</p>
          <p className="mt-0.5 text-sm text-ink/65">
            {rangeOf(mine)}
            {mine.expiresAt && (
              <>
                <span aria-hidden className="mx-2 text-ink/25">
                  ·
                </span>
                {t("memorial.heldUntil", { date: formatDateTime(mine.expiresAt, locale, timeZone) })}
              </>
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link className="btn-ink flex-1" href={`/m/${state.slug}/read/${mine.no}`}>
              {t("memorial.continue")}
            </Link>
            <button className="btn-quiet" onClick={() => setAsking("giveBack")} type="button">
              {t("memorial.giveBack")}
            </button>
          </div>
        </section>
      )}

      {isOpen && !complete && (
        <section className="no-print mt-8 flex flex-col gap-3">
          {!mine &&
            (openParts.length > 0 ? (
              <button
                className="btn-ink"
                onClick={() => {
                  setMessage(null);
                  setSheet("pick");
                }}
                type="button"
              >
                {t("memorial.readPart")}
              </button>
            ) : (
              <p className="text-center text-sm text-ink/65">{t("memorial.allTaken")}</p>
            ))}
          <Link className={mine || openParts.length === 0 ? "btn-ink" : "btn-line"} href={`/m/${state.slug}/dua`}>
            {t("memorial.makeDua")}
          </Link>
          <Link
            className="mt-1 self-center text-[0.9rem] text-sage underline decoration-sage/30 underline-offset-4"
            href={`/m/${state.slug}/read/${(mine ?? openParts[0] ?? state.parts[0]).no}?mode=listen`}
          >
            {t("reader.listenMode")}
          </Link>
        </section>
      )}

      {state.sadaqahUrl && (
        <a
          className="card no-print mt-8 block px-5 py-4 hover:border-sage"
          href={state.sadaqahUrl}
          rel="noreferrer"
          target="_blank"
        >
          <span className="block font-serif text-[1.05rem]">{t("memorial.sadaqah")}</span>
          <span className="mt-0.5 block text-[0.85rem] text-ink/65">{t("memorial.sadaqahHint")}</span>
        </a>
      )}

      {state.notes.length > 0 && (
        <section className="mt-12">
          <h2 className="eyebrow mb-4 text-center">{t("memorial.notesTitle")}</h2>
          <ul className="flex flex-col gap-3">
            {state.notes.map((note) => (
              <li className="card px-5 py-4 font-serif text-[1.02rem] leading-relaxed text-ink/85" key={note.id}>
                {note.body}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="no-print mt-12 text-center text-[0.78rem] text-ink/65">
        {reported ? (
          t("memorial.reportDone")
        ) : (
          <button
            className="min-h-[2.75rem] underline decoration-ink/20 underline-offset-4 hover:text-ink/70"
            onClick={() => setAsking("report")}
            type="button"
          >
            {t("memorial.report")}
          </button>
        )}
      </p>

      <ConfirmSheet
        cancelLabel={t("app.cancel")}
        closeLabel={t("app.close")}
        confirmLabel={asking === "report" ? t("memorial.report") : t("memorial.giveBack")}
        onCancel={() => setAsking(null)}
        onConfirm={asking === "report" ? report : giveBack}
        open={asking !== null}
        title={asking === "report" ? t("memorial.reportConfirm") : t("memorial.giveBackConfirm")}
      />

      <Sheet
        closeLabel={t("app.close")}
        onClose={() => setSheet("closed")}
        open={sheet !== "closed"}
        title={sheet === "form" && chosen ? t("claim.title", { part: partName(chosen) }) : t("claim.pick")}
      >
        {message && (
          <p className="mb-4 rounded-xl border border-rule bg-leaf px-4 py-3 text-sm" role="status">
            {message}
          </p>
        )}

        {sheet === "pick" && (
          <ul className="grid grid-cols-1 gap-2">
            {openParts.map((part) => (
              <li key={part.no}>
                <button
                  className="flex min-h-[3.25rem] w-full items-center justify-between gap-3 rounded-xl border border-rule bg-leaf px-4 text-start hover:border-sage"
                  onClick={() => pick(part.no)}
                  type="button"
                >
                  <span className="font-medium">{partName(part.no)}</span>
                  <span className="truncate text-sm text-ink/65">{rangeOf(part)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {sheet === "form" && chosenPart && (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              claim();
            }}
          >
            <p className="-mt-2 text-sm text-ink/65">{rangeOf(chosenPart)}</p>
            <p className="text-[0.95rem] leading-relaxed text-ink/80">{t("claim.hold", { duration })}</p>

            <div>
              <label className="label" htmlFor="reader-name">
                {t("claim.name")}
              </label>
              <input
                autoComplete="given-name"
                className="field"
                id="reader-name"
                maxLength={40}
                onChange={(event) => setName(event.target.value)}
                placeholder={t("claim.namePh")}
                value={name}
              />
              <p className="hint">{t("claim.nameHint")}</p>
            </div>

            <label className="flex min-h-[2.75rem] items-center gap-3 text-[0.95rem]">
              <input
                checked={showName}
                className="h-5 w-5 accent-[rgb(var(--sage))]"
                onChange={(event) => setShowName(event.target.checked)}
                type="checkbox"
              />
              {t("claim.showName")}
            </label>

            <button className="btn-ink" disabled={busy || Boolean(mine)} type="submit">
              {t("claim.submit")}
            </button>

            {state.viewer.signedIn ? (
              <p className="text-center text-[0.8rem] text-ink/65">{t("claim.signedIn")}</p>
            ) : (
              <a
                className="text-center text-[0.85rem] text-sage underline decoration-sage/30 underline-offset-4"
                href={`/api/auth/start?returnTo=${encodeURIComponent(`/m/${state.slug}?claim=${chosenPart.no}`)}`}
              >
                {t("claim.orSignIn")}
              </a>
            )}

            <Link
              className="text-center text-[0.85rem] text-sage underline decoration-sage/30 underline-offset-4"
              href={`/m/${state.slug}/read/${chosenPart.no}?mode=listen`}
            >
              {t("claim.orListen")}
            </Link>

            <details className="rounded-xl border border-rule px-4 py-3 text-sm text-ink/70">
              <summary className="cursor-pointer select-none text-ink/80">{t("claim.intention")}</summary>
              <p className="mt-2 leading-relaxed">{t("claim.intentionBody")}</p>
            </details>
          </form>
        )}
      </Sheet>
    </main>
  );
}
