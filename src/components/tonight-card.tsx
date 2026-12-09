"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

export interface TonightPart {
  /** "Juz 12". */
  label: string;
  no: number;
  /** The surahs it spans. */
  range: string;
  /** How it stands for this visitor: open to take, their own, with another reader, or read. */
  state: "done" | "mine" | "open" | "taken";
}

interface Props {
  /** Parts of earlier nights that are still open: a few to show, and how many more there are. */
  also: { label: string; no: number }[];
  alsoMore: number;
  /** "Tonight" or "Today", with the night's number. */
  eyebrow: string;
  /** Where "Listen" leads, or null when there is nothing to offer. */
  listenHref: string | null;
  /** Opens the full list of nights. */
  onChoose: () => void;
  /** Asks to give back the visitor's own part, when it is one of tonight's. */
  onGiveBack: () => void;
  onPick: (partNo: number) => void;
  parts: TonightPart[];
  readHref: (partNo: number) => string;
}

/**
 * Tonight's part of a Ramadan khatam. It says what tonight holds and how it
 * stands. Parts of earlier nights that are still open are offered beside it,
 * without a word about lateness.
 */
export default function TonightCard({
  also,
  alsoMore,
  eyebrow,
  listenHref,
  onChoose,
  onGiveBack,
  onPick,
  parts,
  readHref,
}: Props) {
  const t = useTranslations();

  return (
    <section className="card animate-fade px-5 py-5">
      <p className="eyebrow text-gold-ink">{eyebrow}</p>

      <ul className="mt-2 flex flex-col gap-5">
        {parts.map((part) => (
          <li key={part.no}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="shrink-0 font-serif text-[1.35rem] leading-snug">{part.label}</p>
              <p className="truncate text-sm text-ink/65">{part.range}</p>
            </div>

            {part.state === "open" && (
              <button className="btn-ink mt-3 w-full" onClick={() => onPick(part.no)} type="button">
                {t("ramadan.read", { part: part.label })}
              </button>
            )}
            {part.state === "mine" && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link className="btn-ink flex-1" href={readHref(part.no)}>
                  {t("memorial.continue")}
                </Link>
                <button className="btn-quiet" onClick={onGiveBack} type="button">
                  {t("memorial.giveBack")}
                </button>
              </div>
            )}
            {part.state === "taken" && (
              <p className="mt-2 flex items-center gap-2.5 text-sm text-sage">
                <span aria-hidden className="h-px w-6 bg-sage" />
                {t("ramadan.beingRead")}
              </p>
            )}
            {part.state === "done" && (
              <p className="mt-2 flex items-center gap-2.5 text-sm text-gold-ink">
                <span aria-hidden className="gold-leaf h-2.5 w-6 rounded-[3px]" />
                {t("ramadan.readDone")}
              </p>
            )}
          </li>
        ))}
      </ul>

      {also.length > 0 && (
        <div className="mt-5 border-t border-rule pt-4">
          <p className="text-[0.8rem] text-ink/65">{t("ramadan.alsoOpen")}</p>
          <ul className="mt-2 flex flex-wrap items-center gap-2">
            {also.map((part) => (
              <li key={part.no}>
                <button
                  className="min-h-[2.75rem] rounded-full border border-rule bg-paper px-4 text-sm hover:border-sage"
                  onClick={() => onPick(part.no)}
                  type="button"
                >
                  {part.label}
                </button>
              </li>
            ))}
            {alsoMore > 0 && (
              <li>
                <button className="min-h-[2.75rem] px-2 text-sm text-sage underline-offset-4 hover:underline" onClick={onChoose} type="button">
                  {t("ramadan.more", { count: alsoMore })}
                </button>
              </li>
            )}
          </ul>
        </div>
      )}

      <div className="-mb-2 mt-3 flex flex-wrap items-center justify-between gap-x-4">
        <button
          className="min-h-[2.75rem] text-[0.9rem] text-sage underline decoration-sage/30 underline-offset-4"
          onClick={onChoose}
          type="button"
        >
          {t("ramadan.chooseNight")}
        </button>
        {listenHref && (
          <Link className="inline-flex min-h-[2.75rem] items-center text-[0.9rem] text-sage underline decoration-sage/30 underline-offset-4" href={listenHref}>
            {t("ramadan.listen")}
          </Link>
        )}
      </div>
    </section>
  );
}
