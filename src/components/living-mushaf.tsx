"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { PartStatus } from "@/lib/memorial-types";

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
  /** Parts of tonight, in a Ramadan khatam: their band is outlined in gold and carries a small crescent. */
  tonight?: number[];
  /** 30 parts fill one band each; 60 parts split every band in two. */
  unit: "hizb" | "juz";
}

// Geometry of the open mushaf, in viewBox units.
const W = 360;
const H = 318;
const SPINE = W / 2;
const PAGE_W = 160;
const TOP = 16;
const PAGE_H = 286;
const FRAME = 9;
const BANDS = 15;
const PITCH = 17.2;
const BAND_H = 12;
const BAND_TOP = TOP + FRAME + 6.5;

// Text that sits on gold leaf, in both light and dark themes.
const ON_GOLD = "#33270f";
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const pageX = (side: "left" | "right") => (side === "right" ? SPINE + 4 : SPINE - 4 - PAGE_W);

/** A page that bows gently toward the spine, like an open book lying flat. */
const pagePath = (side: "left" | "right") => {
  const outer = side === "right" ? SPINE + 4 + PAGE_W : SPINE - 4 - PAGE_W;
  const inner = side === "right" ? SPINE + 4 : SPINE - 4;
  const bottom = TOP + PAGE_H;
  const mid = (outer + inner) / 2;
  return `M${inner} ${TOP + 5} Q${mid} ${TOP - 4} ${outer} ${TOP + 2} V${bottom - 2} Q${mid} ${bottom - 8} ${inner} ${bottom + 1} Z`;
};

/**
 * The living mushaf: an open mushaf of two facing pages, fifteen juz to a page.
 * An open part is a faint outline, a part being read carries a thin ink line,
 * and a finished part fills with gold leaf.
 */
export default function LivingMushaf({ complete, introduce, label, numeral, onPick, partLabel, parts, tonight, unit }: Props) {
  const svg = useRef<SVGSVGElement | null>(null);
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
    const element = svg.current;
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

  const perBand = unit === "hizb" ? 2 : 1;
  const order = new Map(
    parts
      .filter((part) => part.status !== "open")
      .map((part, index) => [part.no, index] as const),
  );
  const byNo = new Map(parts.map((part) => [part.no, part]));
  const format = numeral ?? ((n: number) => String(n));
  const tonightParts = new Set(tonight ?? []);

  const bands = Array.from({ length: BANDS * 2 }, (_, index) => {
    // The right page is read first: juz 1 to 15 run down it, 16 to 30 down the left.
    const side = index < BANDS ? "right" : "left";
    const row = index % BANDS;
    const x = pageX(side) + FRAME + 5;
    const y = BAND_TOP + row * PITCH;
    const width = PAGE_W - (FRAME + 5) * 2;
    return { juz: index + 1, side, width, x, y } as const;
  });

  return (
    <svg
      aria-label={label}
      className="living-mushaf block h-auto w-full select-none"
      ref={svg}
      role="group"
      viewBox={`0 0 ${W} ${H}`}
    >
      <style>{`
        .living-mushaf .leaf-in { transform-box: fill-box; transform-origin: 100% 50%; animation: jariyah-leaf 1100ms cubic-bezier(0.22, 0.8, 0.2, 1) both; }
        .living-mushaf .line-in { stroke-dasharray: 1; stroke-dashoffset: 1; animation: jariyah-line 800ms cubic-bezier(0.22, 0.8, 0.2, 1) forwards; }
        .living-mushaf .await { opacity: 0; }
        .living-mushaf .sheen { animation: jariyah-sheen 2400ms cubic-bezier(0.4, 0, 0.2, 1) 500ms both; }
        .living-mushaf [role="button"] { cursor: pointer; outline: none; }
        .living-mushaf [role="button"]:focus-visible .hit { stroke: rgb(var(--sage)); stroke-width: 1.5; }
        @media (hover: hover) and (pointer: fine) { .living-mushaf [role="button"]:hover .band { stroke: rgb(var(--sage)); } }
        @keyframes jariyah-leaf { from { transform: scaleX(0); opacity: 0.4; filter: brightness(1.5); } 55% { transform: scaleX(1); opacity: 1; filter: brightness(1.4); } to { transform: scaleX(1); opacity: 1; filter: brightness(1); } }
        @keyframes jariyah-line { to { stroke-dashoffset: 0; } }
        @keyframes jariyah-sheen { from { transform: translateX(-70%); opacity: 0; } 15% { opacity: 1; } 85% { opacity: 1; } to { transform: translateX(70%); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) {
          .living-mushaf .sheen { display: none; }
          @keyframes jariyah-leaf { from { opacity: 0; } to { opacity: 1; } }
        }
      `}</style>

      <defs>
        <linearGradient id="jariyah-gutter" x1="0" x2="1">
          <stop offset="0" stopColor="rgb(var(--ink))" stopOpacity="0" />
          <stop offset="0.5" stopColor="rgb(var(--ink))" stopOpacity="0.13" />
          <stop offset="1" stopColor="rgb(var(--ink))" stopOpacity="0" />
        </linearGradient>
        {/* Real gold leaf. The pattern is laid across the whole drawing, so every band shows a different piece of it. */}
        <pattern height="132" id="jariyah-gold" patternUnits="userSpaceOnUse" width="132">
          <rect fill="rgb(var(--gold))" height="132" width="132" />
          <image height="132" href="/art/gold-leaf.webp" preserveAspectRatio="none" width="132" />
        </pattern>
        <linearGradient id="jariyah-bevel" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.3" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.75" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.16" />
        </linearGradient>
        <linearGradient id="jariyah-light" x1="0" x2="1">
          <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* The block of pages beneath, then the two open pages. */}
      {(["left", "right"] as const).map((side) => (
        <g key={side}>
          <path
            d={pagePath(side)}
            fill="rgb(var(--leaf))"
            stroke="rgb(var(--rule))"
            transform={`translate(${side === "right" ? 5 : -5} 5)`}
          />
          <path
            d={pagePath(side)}
            fill="rgb(var(--leaf))"
            stroke="rgb(var(--rule))"
            transform={`translate(${side === "right" ? 2.5 : -2.5} 2.5)`}
          />
          <path d={pagePath(side)} fill="rgb(var(--leaf))" stroke="rgb(var(--ink) / 0.28)" strokeWidth="0.9" />
          <rect
            fill="none"
            height={PAGE_H - FRAME * 2 - 4}
            rx="2"
            stroke="rgb(var(--gold) / 0.55)"
            strokeWidth="0.7"
            width={PAGE_W - FRAME * 2}
            x={pageX(side) + FRAME}
            y={TOP + FRAME + 1}
          />
          <rect
            fill="none"
            height={PAGE_H - FRAME * 2 - 8}
            rx="1.2"
            stroke="rgb(var(--ink) / 0.16)"
            strokeWidth="0.5"
            width={PAGE_W - FRAME * 2 - 4}
            x={pageX(side) + FRAME + 2}
            y={TOP + FRAME + 3}
          />
        </g>
      ))}
      <rect fill="url(#jariyah-gutter)" height={PAGE_H - 4} width="26" x={SPINE - 13} y={TOP + 3} />

      {bands.map((band) =>
        Array.from({ length: perBand }, (_, half) => {
          const partNo = unit === "hizb" ? (band.juz - 1) * 2 + half + 1 : band.juz;
          const part = byNo.get(partNo) ?? { no: partNo, status: "open" as PartStatus };
          const gap = perBand === 2 ? 3 : 0;
          const width = (band.width - gap) / perBand;
          // Within a band the first half sits on the right, as the text is read.
          const x = perBand === 2 && half === 0 ? band.x + width + gap : band.x;
          const midY = band.y + BAND_H / 2;
          const interactive = Boolean(onPick) && (part.status === "open" || part.mine);
          const isTonight = tonightParts.has(partNo);
          const isFresh = fresh.has(partNo);
          const delay = intro === "play" ? { animationDelay: `${(order.get(partNo) ?? 0) * 70}ms` } : undefined;
          const leafClass = intro === "wait" ? "await" : isFresh || intro === "play" ? "leaf-in" : undefined;
          const lineClass = intro === "wait" ? "await" : isFresh || intro === "play" ? "line-in" : undefined;
          const pick = () => onPick?.(partNo);

          return (
            <g
              aria-label={partLabel?.(part)}
              key={partNo}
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
              <rect
                className="band"
                fill="none"
                height={BAND_H}
                rx="1.6"
                stroke={part.mine ? "rgb(var(--sage))" : isTonight ? "rgb(var(--gold))" : "rgb(var(--ink) / 0.2)"}
                strokeWidth={part.mine || isTonight ? 1 : 0.6}
                width={width}
                x={x}
                y={band.y}
              />

              {part.status === "claimed" && (
                <>
                  <line
                    className={lineClass}
                    pathLength="1"
                    style={delay}
                    stroke="rgb(var(--sage))"
                    strokeLinecap="round"
                    strokeWidth={part.mine ? 1.8 : 1.1}
                    x1={x + width - 15}
                    x2={x + (isTonight ? 16 : 6)}
                    y1={midY}
                    y2={midY}
                  />
                </>
              )}

              {part.status === "done" && (
                <g className={leafClass} style={delay}>
                  <rect fill="url(#jariyah-gold)" height={BAND_H} rx="1.6" width={width} x={x} y={band.y} />
                  <rect fill="url(#jariyah-bevel)" height={BAND_H} rx="1.6" width={width} x={x} y={band.y} />
                </g>
              )}

              {/* Tonight's part: a crescent at the far end of its band, as a mushaf marks its divisions. */}
              {isTonight && (
                <path
                  d="M1.2 -3.4A3.6 3.6 0 1 0 1.2 3.4A3.5 3.5 0 0 1 1.2 -3.4Z"
                  fill={part.status === "done" ? ON_GOLD : "rgb(var(--gold))"}
                  transform={`translate(${x + 8.5} ${midY}) rotate(-24)`}
                />
              )}

              <text
                dominantBaseline="central"
                fill={part.status === "done" && intro !== "wait" ? ON_GOLD : "rgb(var(--ink) / 0.5)"}
                fontSize="6.6"
                fontWeight="500"
                style={{
                  fontVariantNumeric: "tabular-nums",
                  // The numeral darkens as its own band is gilded, not ahead of it.
                  transition: intro === "play" ? "fill 240ms ease" : undefined,
                  transitionDelay: delay?.animationDelay,
                }}
                textAnchor="middle"
                x={x + width - 7.5}
                y={midY + 0.3}
              >
                {format(partNo)}
              </text>

              {interactive && (
                <rect
                  className="hit"
                  fill="transparent"
                  height={PITCH}
                  rx="2"
                  width={width}
                  x={x}
                  y={band.y - (PITCH - BAND_H) / 2}
                />
              )}
            </g>
          );
        }),
      )}

      {complete && (
        <g aria-hidden pointerEvents="none">
          <clipPath id="jariyah-done">
            {bands.map((band) =>
              Array.from({ length: perBand }, (_, half) => {
                const partNo = unit === "hizb" ? (band.juz - 1) * 2 + half + 1 : band.juz;
                if (byNo.get(partNo)?.status !== "done") {
                  return null;
                }

                const gap = perBand === 2 ? 3 : 0;
                const width = (band.width - gap) / perBand;
                const x = perBand === 2 && half === 0 ? band.x + width + gap : band.x;
                return <rect height={BAND_H} key={partNo} rx="1.6" width={width} x={x} y={band.y} />;
              }),
            )}
          </clipPath>
          <g clipPath="url(#jariyah-done)">
            {/* The slant sits on its own group: the animation owns the rectangle's transform. */}
            <g transform={`skewX(-20) translate(${H * 0.18} 0)`}>
              <rect className="sheen" fill="url(#jariyah-light)" height={H} width={W} x={0} y={0} />
            </g>
          </g>
        </g>
      )}
    </svg>
  );
}
