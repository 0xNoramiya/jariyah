"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import ConfirmSheet from "@/components/confirm-sheet";
import LivingMushaf, { type MushafPart } from "@/components/living-mushaf";
import NightHeader from "@/components/night-header";
import { Divider, Shamsa } from "@/components/ornament";
import RamadanVerses from "@/components/ramadan-verses";
import Sheet from "@/components/sheet";
import TonightCard, { type TonightPart } from "@/components/tonight-card";
import { act, useMemorialState, useNow, useTimeZone } from "@/lib/client";
import { localeOf } from "@/lib/constants";
import { formatDateTime, formatDay, formatGregorian, formatHijri } from "@/lib/dates";
import type { MemorialState, StatePart } from "@/lib/memorial-types";
import { chapterOf } from "@/lib/qf/structure";
import type { ChapterName } from "@/lib/qf/types";
import { eveningOfNight, hijriOf, momentOf, nightIsOverAt, nightOfPart, partsOfNight } from "@/lib/ramadan";

interface Props {
  chapters: Record<number, ChapterName>;
  initial: MemorialState;
  /** The server's clock at render, so the first paint agrees on both sides. */
  now: string;
  /** The translation this visitor reads, for the verses of Ramadan. */
  translationId: number | null;
}

// Earlier nights' open parts shown beside tonight's; the rest are behind "and more".
const ALSO_SHOWN = 4;

export default function MemorialView({ chapters, initial, now: serverNow, translationId }: Props) {
  const t = useTranslations();
  const locale = localeOf(useLocale());
  const format = useFormatter();
  const timeZone = useTimeZone();
  const now = useNow(serverNow);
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
  const [versesOpen, setVersesOpen] = useState(false);

  const unit = state.khatam.unit;
  const partName = (no: number) => t(`units.${unit}`, { n: format.number(no) });
  const mine = state.parts.find((part) => part.mine && part.status === "claimed") ?? null;
  const openParts = state.parts.filter((part) => part.status === "open");
  const isOpen = state.status === "open";
  const complete = state.status === "complete" || Boolean(state.khatam.completedAt);

  // A Ramadan khatam: where tonight falls in the month, and which parts are tonight's.
  // Parts keep to their nights for the first khatam only; a later one is read freely.
  const plan = state.ramadan;
  const moment = plan ? momentOf(plan, now, timeZone) : null;
  const nightly = plan && moment && moment.phase !== "after" && state.khatam.round === 1 ? plan : null;
  const tonight = moment?.phase === "during" ? moment : null;
  const nightOf = (partNo: number) => (nightly ? nightOfPart(partNo, nightly.nights, unit) : 0);
  const nightName = (n: number) => t("ramadan.nightOf", { n: format.number(n) });
  const tonightNos = nightly && tonight ? partsOfNight(tonight.night, nightly.nights, unit) : [];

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
    const chapter = chapters[id];
    // Arabic-script pages take the surah's Arabic name from the same API response.
    const own = locale === "ar" || locale === "ur" ? chapter?.arabic : null;
    return own || chapter?.simple || t("units.surah", { n: format.number(id) });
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

  // A part taken ahead of its night waits for that night; otherwise the usual hold applies.
  const waitsForNight = (partNo: number) =>
    nightly !== null &&
    nightIsOverAt(nightly.firstFast, nightOf(partNo)).getTime() > now.getTime() + state.khatam.claimHours * 3_600_000;

  const tonightParts: TonightPart[] = tonightNos.flatMap((no) => {
    const part = state.parts.find((item) => item.no === no);
    if (!part) {
      return [];
    }

    return [
      {
        label: partName(no),
        no,
        range: rangeOf(part),
        state: part.status === "done" ? "done" : part.status === "open" ? "open" : part.mine ? "mine" : "taken",
      },
    ];
  });
  const earlierOpen = tonightNos.length > 0 ? openParts.filter((part) => part.no < tonightNos[0]) : [];
  const completedNight =
    plan && state.khatam.completedAt && state.khatam.round === 1
      ? momentOf(plan, new Date(state.khatam.completedAt), timeZone)
      : null;

  const nav = (
    <div className="no-print flex items-center justify-between text-sm">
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
  );

  const who = (
    <>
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
        <p className="mx-auto mt-4 max-w-[28ch] font-serif text-lg italic leading-snug text-ink/80">{state.remembrance}</p>
      )}
    </>
  );

  return (
    <main className="mx-auto w-full max-w-page px-5 pb-4 pt-5">
      {plan && moment && moment.phase !== "after" ? (
        <NightHeader
          label={
            moment.phase === "before"
              ? t("ramadan.label", { year: plan.hijriYear })
              : t(moment.isNight ? "ramadan.night" : "ramadan.day", { n: format.number(moment.night), year: plan.hijriYear })
          }
          // Before the month, the moon is tonight's own; within it, the night's number is its age.
          moonNight={moment.phase === "before" ? hijriOf(now.toISOString().slice(0, 10)).day : moment.night}
          nav={nav}
          note={
            moment.phase === "before"
              ? t("ramadan.before", { days: moment.daysUntil })
              : moment.lastTen
                ? t("ramadan.lastTen")
                : null
          }
        >
          <div className="mt-5">{who}</div>
          <button
            className="no-print mt-4 min-h-[2.75rem] text-[0.88rem] text-sage underline decoration-sage/40 underline-offset-4"
            onClick={() => setVersesOpen(true)}
            type="button"
          >
            {t("ramadan.verses")}
          </button>
        </NightHeader>
      ) : (
        <>
          <div className="mb-8">{nav}</div>
          <header className="animate-rise text-center">
            {who}
            {plan && <p className="mx-auto mt-4 max-w-[36ch] text-sm leading-relaxed text-ink/65">{t("ramadan.after", { year: plan.hijriYear })}</p>}
            <Divider className="mt-6" />
          </header>
        </>
      )}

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
          partLabel={(part) => {
            const label = t(
              part.mine
                ? "memorial.partMine"
                : part.status === "done"
                  ? "memorial.partDone"
                  : part.status === "claimed"
                    ? "memorial.partClaimed"
                    : "memorial.partOpen",
              { part: partName(part.no) },
            );
            return tonightNos.includes(part.no) ? `${t("ramadan.tonight")}: ${label}` : label;
          }}
          parts={mushafParts}
          tonight={tonightNos}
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

        {state.counts.readingNow > 0 && (
          <p className="mt-1.5 flex animate-fade items-center justify-center gap-2 text-[0.85rem] text-ink/70">
            {/* A small light, as of a lamp left on for someone reading. */}
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-gold shadow-[0_0_0_3px_rgb(var(--gold)/0.18),0_0_10px_2px_rgb(var(--gold)/0.45)]" />
            {t("memorial.readingNow", { count: state.counts.readingNow })}
          </p>
        )}

        <ul className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[0.78rem] text-ink/65">
          {/* The key shows a line of the page as it is drawn: faint, in ink, in gold. */}
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="h-1 w-5 rounded-full bg-ink/20" />
            {t("memorial.legendOpen")}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="h-1 w-5 rounded-full bg-ink/70" />
            {t("memorial.legendClaimed")}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="gold-leaf h-1 w-5 rounded-full" />
            {t("memorial.legendDone")}
          </li>
          {tonight && tonightNos.length > 0 && (
            <li className="flex items-center gap-1.5">
              <svg aria-hidden className="text-gold" height="11" viewBox="-4.5 -4.5 9 9" width="11">
                <path d="M1.2 -3.4A3.6 3.6 0 1 0 1.2 3.4A3.5 3.5 0 0 1 1.2 -3.4Z" fill="currentColor" transform="rotate(-24)" />
              </svg>
              {t(tonight.isNight ? "ramadan.tonight" : "ramadan.today")}
            </li>
          )}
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
              {plan && completedNight?.phase === "during" ? (
                t("ramadan.completedNight", { n: format.number(completedNight.night), year: plan.hijriYear })
              ) : (
                <>
                  {t("memorial.completeOn", { date: formatGregorian(state.khatam.completedAt, locale) })}
                  <span aria-hidden className="mx-2 text-ink/25">
                    ·
                  </span>
                  {formatHijri(state.khatam.completedAt, locale)}
                </>
              )}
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

      {/* A part that is tonight's is shown in tonight's card instead, with the same two choices. */}
      {mine && isOpen && !tonightNos.includes(mine.no) && (
        <section className="card mt-8 animate-fade px-5 py-5">
          <p className="font-serif text-lg">{t("memorial.yourPart", { part: partName(mine.no) })}</p>
          <p className="mt-0.5 text-sm text-ink/65">
            {rangeOf(mine)}
            {nightly && (
              <>
                <span aria-hidden className="mx-2 text-ink/25">
                  ·
                </span>
                {nightName(nightOf(mine.no))}
              </>
            )}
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

      {isOpen && !complete && nightly && moment?.phase === "before" && !mine && openParts.length > 0 && (
        <p className="mx-auto mt-8 max-w-[38ch] text-center leading-relaxed text-ink/75">{t("ramadan.beforeBody")}</p>
      )}

      {isOpen && !complete && nightly && tonight && tonightParts.length > 0 && (
        <div className="no-print mt-8">
          <TonightCard
            also={earlierOpen.slice(0, ALSO_SHOWN).map((part) => ({ label: partName(part.no), no: part.no }))}
            alsoMore={Math.max(earlierOpen.length - ALSO_SHOWN, 0)}
            eyebrow={
              tonight.isNight
                ? `${t("ramadan.tonight")} · ${nightName(tonight.night)}`
                : `${t("ramadan.today")} · ${t("ramadan.dayOf", { n: format.number(tonight.night) })}`
            }
            listenHref={`/m/${state.slug}/read/${tonightParts[0].no}?mode=listen`}
            onChoose={() => {
              setMessage(null);
              setSheet("pick");
            }}
            onGiveBack={() => setAsking("giveBack")}
            onPick={pick}
            parts={tonightParts}
            readHref={(no) => `/m/${state.slug}/read/${no}`}
          />
        </div>
      )}

      {isOpen && !complete && (
        <section className={`no-print flex flex-col gap-3 ${nightly && tonight ? "mt-4" : "mt-8"}`}>
          {!(nightly && tonight) &&
            !mine &&
            (openParts.length > 0 ? (
              <button
                className="btn-ink"
                onClick={() => {
                  setMessage(null);
                  setSheet("pick");
                }}
                type="button"
              >
                {nightly ? t("ramadan.chooseNight") : t("memorial.readPart")}
              </button>
            ) : (
              <p className="text-center text-sm text-ink/65">{t("memorial.allTaken")}</p>
            ))}
          <Link
            className={!(nightly && tonight) && (mine || openParts.length === 0) ? "btn-ink" : "btn-line"}
            href={`/m/${state.slug}/dua`}
          >
            {t("memorial.makeDua")}
          </Link>
          {!(nightly && tonight) && (
            <Link
              className="mt-1 self-center text-[0.9rem] text-sage underline decoration-sage/30 underline-offset-4"
              href={`/m/${state.slug}/read/${(mine ?? openParts[0] ?? state.parts[0]).no}?mode=listen`}
            >
              {t("reader.listenMode")}
            </Link>
          )}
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
        title={
          sheet === "form" && chosen ? t("claim.title", { part: partName(chosen) }) : nightly ? t("ramadan.chooseNight") : t("claim.pick")
        }
      >
        {message && (
          <p className="mb-4 rounded-xl border border-rule bg-leaf px-4 py-3 text-sm" role="status">
            {message}
          </p>
        )}

        {sheet === "pick" && nightly && <p className="-mt-2 mb-4 text-sm leading-relaxed text-ink/65">{t("ramadan.pickHint")}</p>}

        {sheet === "pick" && (
          <ul className="grid grid-cols-1 gap-2">
            {openParts.map((part) => {
              const night = nightOf(part.no);
              const isTonight = tonightNos.includes(part.no);
              return (
                <li key={part.no}>
                  <button
                    className={`flex min-h-[3.25rem] w-full flex-col justify-center gap-0.5 rounded-xl border bg-leaf px-4 py-2.5 text-start hover:border-sage ${isTonight ? "border-gold" : "border-rule"}`}
                    onClick={() => pick(part.no)}
                    type="button"
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{partName(part.no)}</span>
                      <span className="truncate text-sm text-ink/65">{rangeOf(part)}</span>
                    </span>
                    {nightly && (
                      <span className="flex items-baseline justify-between gap-3 text-[0.8rem]">
                        <span className="text-gold-ink">
                          {isTonight && tonight ? t(tonight.isNight ? "ramadan.tonight" : "ramadan.today") : nightName(night)}
                        </span>
                        <span className="truncate text-ink/65">
                          {t("ramadan.eveningOf", { date: formatDay(eveningOfNight(nightly.firstFast, night), locale) })}
                        </span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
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
            <p className="-mt-2 text-sm text-ink/65">
              {rangeOf(chosenPart)}
              {nightly && (
                <>
                  <span aria-hidden className="mx-2 text-ink/25">
                    ·
                  </span>
                  {nightName(nightOf(chosenPart.no))}
                </>
              )}
            </p>
            <p className="text-[0.95rem] leading-relaxed text-ink/80">
              {waitsForNight(chosenPart.no) ? t("ramadan.hold") : t("claim.hold", { duration })}
            </p>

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
              <Link
                className="mt-1 inline-flex min-h-[2.75rem] items-center text-sage underline decoration-sage/30 underline-offset-4"
                href="/library/reading-for-someone-who-has-died"
              >
                {t("claim.intentionLibrary")}
              </Link>
            </details>
          </form>
        )}
      </Sheet>

      {plan && (
        <RamadanVerses
          chapters={chapters}
          lastTen={Boolean(tonight?.lastTen)}
          onClose={() => setVersesOpen(false)}
          open={versesOpen}
          translationId={translationId}
        />
      )}
    </main>
  );
}
