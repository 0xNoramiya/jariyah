"use client";

import { useLayoutEffect, useRef, useState } from "react";

import QuranWords from "@/components/quran-words";
import { pageFontFamily, usePageFonts } from "@/lib/client";
import { chapterOf } from "@/lib/qf/structure";
import type { ChapterName, DuaVerse, MushafLine, PageData } from "@/lib/qf/types";

type Slot =
  | { kind: "basmalah"; n: number }
  | { chapter: number; kind: "header"; n: number }
  | { kind: "text"; line: MushafLine; n: number };

/**
 * Lays a page out as the printed mushaf does: fifteen lines (eight on the two
 * opening pages). Lines without words are where a surah's title band and its
 * basmalah sit.
 */
const buildSlots = (data: PageData): Slot[] => {
  const total = data.page <= 2 ? 8 : 15;
  const byNo = new Map(data.lines.map((line) => [line.line, line]));
  const lastVerse = data.verses[data.verses.length - 1];
  const slots: Slot[] = [];

  for (let n = 1; n <= total; ) {
    const line = byNo.get(n);
    if (line) {
      slots.push({ kind: "text", line, n });
      n += 1;
      continue;
    }

    let end = n;
    while (end <= total && !byNo.has(end)) {
      end += 1;
    }

    const run = end - n;
    const following = byNo.get(end);
    const chapter = following ? chapterOf(following.words[0]?.key ?? "0:0") : (lastVerse?.chapter ?? 0) + 1;
    const takesBasmalah = chapter !== 1 && chapter !== 9;

    if (run >= 2) {
      slots.push({ chapter, kind: "header", n });
      slots.push(takesBasmalah ? { kind: "basmalah", n: n + 1 } : { chapter, kind: "header", n: n + 1 });
    } else if (following && n === 1 && takesBasmalah) {
      // The title band closed the previous page; this page opens on the basmalah.
      slots.push({ kind: "basmalah", n });
    } else {
      slots.push({ chapter, kind: "header", n });
    }

    n = end;
  }

  return slots;
};

const BASE_PX = 40;

export default function MushafPage({
  basmalah,
  chapters,
  currentKey,
  data,
  inRange,
  onVerse,
  surahLabel,
}: {
  basmalah: DuaVerse | null;
  chapters: Record<number, ChapterName>;
  currentKey: string | null;
  data: PageData;
  inRange: (key: string) => boolean;
  onVerse: (key: string) => void;
  surahLabel: (chapter: number) => string;
}) {
  const ready = usePageFonts([data.page]);
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ px: number; short: Set<number> } | null>(null);
  const slots = buildSlots(data);
  const centred = data.page <= 2;

  // Scale the type so the widest line exactly spans the page, as in print.
  useLayoutEffect(() => {
    const node = box.current;
    if (!node) {
      return;
    }

    const measure = () => {
      const widths = new Map<number, number>();
      node.querySelectorAll<HTMLElement>("[data-probe]").forEach((probe) => {
        widths.set(Number(probe.dataset.probe), probe.getBoundingClientRect().width);
      });

      const widest = Math.max(0, ...widths.values());
      if (widest > 0 && node.clientWidth > 0) {
        // A surah's closing line is shorter than the rest and sits centred.
        const short = new Set([...widths].filter(([, width]) => width < widest * 0.84).map(([line]) => line));
        setFit({ px: Math.min((BASE_PX * node.clientWidth) / widest, 46), short });
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [data.page, ready]);

  const family = ready ? pageFontFamily(data.page) : undefined;

  return (
    <div className="relative" ref={box}>
      {/* Off-screen copy of the lines at a known size, used only for measuring. */}
      <div aria-hidden className="quran pointer-events-none invisible absolute h-0 overflow-hidden whitespace-nowrap" style={{ fontFamily: family, fontSize: BASE_PX }}>
        {data.lines.map((line) => (
          <div key={line.line}>
            <span data-probe={line.line}>
              {line.words.map((word) => (ready ? word.glyph : `${word.text} `)).join("")}
            </span>
          </div>
        ))}
      </div>

      <div
        className={`quran transition-opacity duration-300 ${fit ? "opacity-100" : "opacity-0"}`}
        style={{ fontFamily: family, fontSize: fit?.px ?? BASE_PX, lineHeight: 1.82 }}
      >
        {slots.map((slot) => {
          if (slot.kind === "header") {
            const name = chapters[slot.chapter]?.arabic;
            return (
              <div className="gold-leaf my-[0.18em] flex h-[1.46em] rounded-[0.2em] p-[1.5px]" key={slot.n}>
                <div className="relative flex flex-1 items-center justify-center rounded-[0.16em] bg-leaf">
                  <span aria-hidden className="absolute inset-[2.5px] rounded-[0.12em] border border-gold/50" />
                  <span aria-hidden className="gold-leaf star-8 absolute start-[0.45em] h-[0.52em] w-[0.52em]" />
                  <span aria-hidden className="gold-leaf star-8 absolute end-[0.45em] h-[0.52em] w-[0.52em]" />
                  <span className="font-naskh text-[0.5em] leading-none text-ink/85" style={{ fontFamily: "var(--font-naskh)" }}>
                    {name ? `سورة ${name}` : surahLabel(slot.chapter)}
                  </span>
                </div>
              </div>
            );
          }

          if (slot.kind === "basmalah") {
            return (
              <div className="flex h-[1.82em] items-center justify-center" key={slot.n}>
                {basmalah && (
                  <QuranWords
                    className="whitespace-nowrap text-[0.94em] leading-none"
                    words={basmalah.words.filter((word) => !word.end)}
                  />
                )}
              </div>
            );
          }

          return (
            <div
              className={`flex whitespace-nowrap ${centred || fit?.short.has(slot.n) ? "justify-center" : "justify-between"}`}
              key={slot.n}
              lang="ar"
            >
              {slot.line.words.map((word, index) => {
                const dim = !inRange(word.key);
                const active = currentKey === word.key;
                return (
                  <span
                    className={`cursor-pointer rounded-[0.12em] transition-colors duration-200 ${dim ? "opacity-25" : ""} ${active ? "bg-sage/20" : ""}`}
                    key={`${word.key}-${index}`}
                    onClick={dim ? undefined : () => onVerse(word.key)}
                  >
                    {ready ? word.glyph : word.text}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
