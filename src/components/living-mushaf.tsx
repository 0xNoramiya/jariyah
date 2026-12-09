"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { PartStatus } from "@/lib/memorial-types";
import { lineOfPart, MUSHAF_H, MUSHAF_MARK, MUSHAF_PITCH, MUSHAF_W } from "@/lib/mushaf-art";

export interface MushafPart {
  mine?: boolean;
  no: number;
  status: PartStatus;
}

interface Props {
  /** The khatam is complete: the gold catches the light once. */
  complete?: boolean;
  /** Gild the finished parts one after another when the drawing scrolls into view. */
  introduce?: boolean;
  /** Accessible summary of the whole drawing. */
  label: string;
  /** Formats a part number in the reader's numerals. */
  numeral?: (n: number) => string;
  onPick?: (partNo: number) => void;
  partLabel?: (part: MushafPart) => string;
  parts: MushafPart[];
  /** Parts of tonight, in a Ramadan khatam: their line is softly lit and opens with a small crescent. */
  tonight?: number[];
  /** 30 parts take a line each; 60 parts share a line in pairs. */
  unit: "hizb" | "juz";
}

// The pages are painted paper in both themes, so what is written on them keeps its own colours.
const INK = "#3A3226";
const SAGE = "#4A6B57";
const GOLD = "#B08D57";
const GOLD_EDGE = "#7C5C22";
const LAMPLIGHT = "#F2CE73";
const ON_GOLD = "#2E220B";
const ON_SAGE = "#FBF6E6";
const CRESCENT = "M1.2 -3.4A3.6 3.6 0 1 0 1.2 3.4A3.5 3.5 0 0 1 1.2 -3.4Z";
// Room kept at the start of tonight's line for its crescent.
const LEAD = 34;

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The living mushaf: a painted mushaf lying open, fifteen lines to a page. Each
 * part of the khatam is one line. A line not yet read is faint, a line being
 * read is in ink, and a finished line is gilded. The painting carries no
 * script; the lines are plain strokes.
 */
export default function LivingMushaf({ complete, introduce, label, numeral, onPick, partLabel, parts, tonight, unit }: Props) {
  const root = useRef<HTMLDivElement | null>(null);
  const [intro, setIntro] = useState<"idle" | "play" | "wait">("idle");
  const previous = useRef<Map<number, PartStatus> | null>(null);
  const fresh = new Set<number>();

  if (previous.current) {
    for (const part of parts) {
      if (previous.current.get(part.no) !== part.status) {
        fresh.add(part.no);
      }
    }
  }

  useEffect(() => {
    previous.current = new Map(parts.map((part) => [part.no, part.status]));
  });

  // The introduction plays only when the drawing starts below the fold, so that
  // nothing already on screen is hidden and shown again.
  useBrowserLayoutEffect(() => {
    const element = root.current;
    if (!introduce || !element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    if (element.getBoundingClientRect().top < window.innerHeight * 0.85) {
      return;
    }

    setIntro("wait");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIntro("play");
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [introduce]);

  const total = unit === "hizb" ? 60 : 30;
  const order = new Map(
    parts
      .filter((part) => part.status !== "open")
      .map((part, index) => [part.no, index] as const),
  );
  const byNo = new Map(parts.map((part) => [part.no, part]));
  const format = numeral ?? ((n: number) => String(n));
  const tonightParts = new Set(tonight ?? []);
  const ring = MUSHAF_MARK / 2 - 1;
  const lines = Array.from({ length: total }, (_, index) => {
    const no = index + 1;
    return lineOfPart(no, unit, tonightParts.has(no) ? LEAD : 0);
  });

  return (
    <div className="living-mushaf relative aspect-[9/8] w-full select-none dark:brightness-[0.94] print:brightness-100" ref={root}>
      <Image
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full [filter:drop-shadow(0_10px_16px_rgb(52_38_14/0.2))] print:[filter:none]"
        height={1152}
        priority={!introduce}
        src="/art/mushaf.webp"
        unoptimized
        width={1296}
      />

      <svg
        aria-label={label}
        className="absolute inset-0 h-full w-full"
        role="group"
        viewBox={`0 0 ${MUSHAF_W} ${MUSHAF_H}`}
      >
        <style>{`
          .living-mushaf .word-in { animation: jariyah-word 460ms ease-out both; }
          .living-mushaf .seal-in { transform-box: fill-box; transform-origin: center; animation: jariyah-seal 560ms cubic-bezier(0.22, 0.8, 0.2, 1) both; }
          .living-mushaf .await { opacity: 0; }
          .living-mushaf .sheen { animation: jariyah-sheen 2400ms cubic-bezier(0.4, 0, 0.2, 1) 500ms both; }
          .living-mushaf [role="button"] { cursor: pointer; outline: none; }
          .living-mushaf [role="button"]:focus-visible .hit { stroke: ${SAGE}; stroke-width: 2.5; }
          .living-mushaf .faint { transition: opacity 150ms ease; }
          @media (hover: hover) and (pointer: fine) { .living-mushaf [role="button"]:hover .faint { opacity: 0.34; } }
          @keyframes jariyah-word { from { opacity: 0; } to { opacity: 1; } }
          @keyframes jariyah-seal { from { opacity: 0; transform: scale(0.7); } to { opacity: 1; transform: scale(1); } }
          @keyframes jariyah-sheen { from { transform: translateX(-70%); opacity: 0; } 15% { opacity: 1; } 85% { opacity: 1; } to { transform: translateX(70%); opacity: 0; } }
          @media (prefers-reduced-motion: reduce) {
            .living-mushaf .sheen { display: none; }
            @keyframes jariyah-seal { from { opacity: 0; } to { opacity: 1; } }
          }
        `}</style>

        <defs>
          {/* Real gold leaf. The pattern is laid across the whole drawing, so every line shows a different piece of it. */}
          <pattern height="396" id="jariyah-gold" patternUnits="userSpaceOnUse" width="396">
            <rect fill={GOLD} height="396" width="396" />
            <image height="396" href="/art/gold-leaf.webp" preserveAspectRatio="none" width="396" />
          </pattern>
          <linearGradient id="jariyah-light" x1="0" x2="1">
            <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.7" />
            <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {lines.map((line) => {
          const part = byNo.get(line.no) ?? { no: line.no, status: "open" as PartStatus };
          const done = part.status === "done";
          const written = part.status !== "open";
          const interactive = Boolean(onPick) && (part.status === "open" || part.mine);
          const isTonight = tonightParts.has(line.no);
          const animate = fresh.has(line.no) || intro === "play";
          const base = intro === "play" ? (order.get(line.no) ?? 0) * 90 : 0;
          const top = line.cy - line.ink / 2;
          const colour = done ? "url(#jariyah-gold)" : part.mine ? SAGE : INK;
          const pick = () => onPick?.(line.no);

          return (
            <g
              aria-label={partLabel?.(part)}
              key={line.no}
              onClick={interactive ? pick : undefined}
              onKeyDown={
                interactive
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        pick();
                      }
                    }
                  : undefined
              }
              role={interactive ? "button" : "img"}
              tabIndex={interactive ? 0 : undefined}
            >
              {/* Tonight's line is softly lit and opens with a crescent. */}
              {isTonight && (
                <>
                  <rect
                    fill={LAMPLIGHT}
                    height={MUSHAF_PITCH - 8}
                    opacity="0.42"
                    rx="10"
                    width={line.width + 12}
                    x={line.x - 6}
                    y={line.cy - MUSHAF_PITCH / 2 + 4}
                  />
                  <path d={CRESCENT} fill={GOLD_EDGE} transform={`translate(${line.x + line.width - 13} ${line.cy}) scale(3.4) rotate(-24)`} />
                </>
              )}

              {/* The words as they wait to be read. */}
              <g className="faint" opacity="0.19">
                {line.words.map((word, index) => (
                  <rect fill={INK} height={line.ink} key={index} rx={line.ink / 2} width={word.width} x={word.x} y={top} />
                ))}
                {line.marks.map((cx) => (
                  <circle cx={cx} cy={line.cy} fill="none" key={cx} r={ring} stroke={INK} strokeWidth="1.8" />
                ))}
              </g>

              {/* The same words in ink while they are read, and in gold once they are. */}
              {written && (
                <g className={intro === "wait" ? "await" : undefined} opacity={done || part.mine ? 1 : 0.72}>
                  {line.words.map((word, index) => (
                    <rect
                      className={animate ? "word-in" : undefined}
                      fill={colour}
                      height={line.ink}
                      key={index}
                      rx={line.ink / 2}
                      stroke={done ? GOLD_EDGE : undefined}
                      strokeOpacity={done ? 0.5 : undefined}
                      strokeWidth={done ? 0.9 : undefined}
                      style={animate ? { animationDelay: `${base + index * 45}ms` } : undefined}
                      width={word.width}
                      x={word.x}
                      y={top}
                    />
                  ))}
                  {line.marks.map((cx, index) => (
                    <circle
                      className={animate ? "word-in" : undefined}
                      cx={cx}
                      cy={line.cy}
                      fill="none"
                      key={cx}
                      r={ring}
                      stroke={done ? GOLD_EDGE : colour}
                      strokeWidth="1.8"
                      style={animate ? { animationDelay: `${base + (index + 1) * 160}ms` } : undefined}
                    />
                  ))}
                </g>
              )}

              {/* The marker that closes the line holds the part's number. */}
              <circle
                cx={line.seal.cx}
                cy={line.cy}
                fill="none"
                r={line.seal.r - 1}
                stroke={written && !done ? (part.mine ? SAGE : INK) : GOLD_EDGE}
                strokeOpacity={written ? 0.85 : 0.6}
                strokeWidth="1.6"
              />
              {(done || part.mine) && (
                <g className={intro === "wait" ? "await" : undefined}>
                  <circle
                    className={animate ? "seal-in" : undefined}
                    cx={line.seal.cx}
                    cy={line.cy}
                    fill={done ? "url(#jariyah-gold)" : SAGE}
                    r={line.seal.r - 1}
                    stroke={done ? GOLD_EDGE : SAGE}
                    strokeOpacity="0.7"
                    strokeWidth="1.2"
                    style={animate ? { animationDelay: `${base + line.words.length * 45}ms` } : undefined}
                  />
                </g>
              )}
              <text
                dominantBaseline="central"
                fill={done && intro !== "wait" ? ON_GOLD : part.mine && !done ? ON_SAGE : INK}
                fillOpacity={done || part.mine ? 1 : written ? 0.9 : 0.62}
                fontSize={line.seal.r * 1.12}
                fontWeight="500"
                style={{
                  fontVariantNumeric: "tabular-nums",
                  // The numeral darkens as its own line is gilded, not ahead of it.
                  transition: intro === "play" ? "fill 240ms ease" : undefined,
                  transitionDelay: intro === "play" ? `${base + line.words.length * 45}ms` : undefined,
                }}
                textAnchor="middle"
                x={line.seal.cx}
                y={line.cy + 0.6}
              >
                {format(line.no)}
              </text>

              {interactive && (
                <rect
                  className="hit"
                  fill="transparent"
                  height={MUSHAF_PITCH}
                  rx="10"
                  width={line.width + 12}
                  x={line.x - 6}
                  y={line.cy - MUSHAF_PITCH / 2}
                />
              )}
            </g>
          );
        })}

        {complete && (
          <g aria-hidden pointerEvents="none">
            <clipPath id="jariyah-done">
              {/* A clip path takes shapes only, so the lines are laid in it without groups. */}
              {lines
                .filter((line) => byNo.get(line.no)?.status === "done")
                .flatMap((line) => [
                  ...line.words.map((word, index) => (
                    <rect
                      height={line.ink}
                      key={`${line.no}-${index}`}
                      rx={line.ink / 2}
                      width={word.width}
                      x={word.x}
                      y={line.cy - line.ink / 2}
                    />
                  )),
                  <circle cx={line.seal.cx} cy={line.cy} key={`${line.no}-seal`} r={line.seal.r - 1} />,
                ])}
            </clipPath>
            <g clipPath="url(#jariyah-done)">
              {/* The slant sits on its own group: the animation owns the rectangle's transform. */}
              <g transform={`skewX(-20) translate(${MUSHAF_H * 0.18} 0)`}>
                <rect className="sheen" fill="url(#jariyah-light)" height={MUSHAF_H} width={MUSHAF_W} x={0} y={0} />
              </g>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}
