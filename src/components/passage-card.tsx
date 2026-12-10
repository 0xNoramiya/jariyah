"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { shelfKey, type LibraryPassage } from "@/lib/library/shelves";

/** Passages longer than this open folded, with a plain control to unfold them. */
const FOLD_AT = 700;

/**
 * The library marks a heading in a passage with "#" at the start of its line.
 * That mark is the library's, not the author's, so it is not shown. No word
 * of the passage is touched.
 */
const withoutHeadingMarks = (text: string): string => text.replace(/^#{1,6}[ \t]+/gm, "");

/**
 * One passage from the library: the shelf it stands on, its citation, the
 * author's words as printed, and the way to the source. Nothing is added to
 * the text and nothing is taken out; a long passage is only folded.
 */
export default function PassageCard({ passage }: { passage: LibraryPassage }) {
  const t = useTranslations("library");
  const textId = useId();
  const long = passage.text.length > FOLD_AT;
  const [open, setOpen] = useState(false);

  return (
    <article className="card px-4 pb-3 pt-4 sm:px-5">
      <p className="eyebrow">{t(`shelf_${shelfKey(passage.shelf)}`)}</p>
      <h3 className="mt-1.5 font-serif text-[1.05rem] leading-snug [overflow-wrap:anywhere]">{passage.citation}</h3>

      <div className="relative mt-4">
        <p
          className={`whitespace-pre-line font-naskh text-[1.3rem] leading-[2.05] text-ink [overflow-wrap:anywhere] ${
            long && !open ? "max-h-[21rem] overflow-hidden" : ""
          }`}
          dir="rtl"
          id={textId}
          lang="ar"
        >
          {withoutHeadingMarks(passage.text)}
        </p>
        {long && !open && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-leaf to-transparent"
          />
        )}
      </div>

      {long && (
        <button
          aria-controls={textId}
          aria-expanded={open}
          className="btn-quiet mt-1 min-h-[2.75rem] px-0 text-[0.9rem]"
          onClick={() => setOpen(!open)}
          type="button"
        >
          {open ? t("showLess") : t("showAll")}
        </button>
      )}

      <p className="mt-2 flex flex-wrap gap-x-5 border-t border-rule pt-1 text-[0.85rem]">
        <a
          className="inline-flex min-h-[2.75rem] items-center text-sage underline decoration-sage/30 underline-offset-4 hover:decoration-sage"
          href={passage.url}
          rel="noreferrer"
          target="_blank"
        >
          {t("openQaf")}
        </a>
        <a
          className="inline-flex min-h-[2.75rem] items-center text-sage underline decoration-sage/30 underline-offset-4 hover:decoration-sage"
          href={passage.printUrl}
          rel="noreferrer"
          target="_blank"
        >
          {t("openPrint")}
        </a>
      </p>
    </article>
  );
}
