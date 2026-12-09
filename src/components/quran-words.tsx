"use client";

import { Fragment } from "react";

import { pageFontFamily, usePageFonts } from "@/lib/client";

export interface GlyphWord {
  end: boolean;
  glyph: string;
  key: string;
  page: number;
  text: string;
}

/**
 * Quran text as QCF V2 glyphs in each page's own font. Until a font has
 * loaded, the QPC Hafs text from the same API response is shown instead.
 */
export default function QuranWords({
  className = "",
  words,
}: {
  className?: string;
  words: GlyphWord[];
}) {
  const pages = [...new Set(words.map((word) => word.page))].sort((a, b) => a - b);
  const ready = usePageFonts(pages);

  return (
    <p className={`quran ${className}`} dir="rtl" lang="ar">
      {words.map((word, index) => (
        <Fragment key={`${word.key}-${index}`}>
          {/* Glyph codes carry no spaces, so each word is its own box with a break point after it. */}
          <span className="inline-block" style={ready ? { fontFamily: pageFontFamily(word.page) } : undefined}>
            {ready ? word.glyph : word.text}
          </span>
          {ready ? <wbr /> : " "}
        </Fragment>
      ))}
    </p>
  );
}
