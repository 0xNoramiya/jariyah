"use client";

import { useEffect, useRef } from "react";

import type { PartStatus } from "@/lib/memorial-types";

export interface MushafPart {
  mine?: boolean;
  no: number;
  status: PartStatus;
}

interface Props {
  /** Accessible summary of the whole drawing. */
  label: string;
  /** Formats a part number in the reader's numerals. */
  numeral?: (n: number) => string;
  onPick?: (partNo: number) => void;
  partLabel?: (part: MushafPart) => string;
  parts: MushafPart[];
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
export default function LivingMushaf({ label, numeral, onPick, partLabel, parts, unit }: Props) {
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

  const perBand = unit === "hizb" ? 2 : 1;
  const byNo = new Map(parts.map((part) => [part.no, part]));
  const format = numeral ?? ((n: number) => String(n));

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
      role="group"
      viewBox={`0 0 ${W} ${H}`}
    >
      <style>{`
        .living-mushaf .leaf-in { transform-box: fill-box; transform-origin: 100% 50%; animation: jariyah-leaf 1900ms cubic-bezier(0.22, 0.61, 0.2, 1) both; }
        .living-mushaf .line-in { stroke-dasharray: 1; stroke-dashoffset: 1; animation: jariyah-line 900ms ease-out forwards; }
        .living-mushaf [role="button"] { cursor: pointer; outline: none; }
        .living-mushaf [role="button"]:focus-visible .hit { stroke: rgb(var(--sage)); stroke-width: 1.5; }
        .living-mushaf [role="button"]:hover .band { stroke: rgb(var(--sage)); }
        @keyframes jariyah-leaf { from { transform: scaleX(0); opacity: 0.35; filter: blur(2.5px); } 60% { filter: blur(0.6px); } to { transform: scaleX(1); opacity: 1; filter: blur(0); } }
        @keyframes jariyah-line { to { stroke-dashoffset: 0; } }
      `}</style>

      <defs>
        <linearGradient id="jariyah-gutter" x1="0" x2="1">
          <stop offset="0" stopColor="rgb(var(--ink))" stopOpacity="0" />
          <stop offset="0.5" stopColor="rgb(var(--ink))" stopOpacity="0.13" />
          <stop offset="1" stopColor="rgb(var(--ink))" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="jariyah-leaf" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="rgb(var(--gold))" stopOpacity="0.82" />
          <stop offset="1" stopColor="rgb(var(--gold))" stopOpacity="1" />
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
          const isFresh = fresh.has(partNo);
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
                stroke={part.mine ? "rgb(var(--sage))" : "rgb(var(--ink) / 0.2)"}
                strokeWidth={part.mine ? 1 : 0.6}
                width={width}
                x={x}
                y={band.y}
              />

              {part.status === "claimed" && (
                <>
                  <line
                    className={isFresh ? "line-in" : undefined}
                    pathLength="1"
                    stroke="rgb(var(--sage))"
                    strokeLinecap="round"
                    strokeWidth={part.mine ? 1.8 : 1.1}
                    x1={x + width - 15}
                    x2={x + 6}
                    y1={midY}
                    y2={midY}
                  />
                </>
              )}

              {part.status === "done" && (
                <g className={isFresh ? "leaf-in" : undefined}>
                  <rect fill="url(#jariyah-leaf)" height={BAND_H} rx="1.6" width={width} x={x} y={band.y} />
                  <line
                    stroke="rgb(var(--leaf) / 0.5)"
                    strokeWidth="0.5"
                    x1={x + 2}
                    x2={x + width - 2}
                    y1={band.y + 1.4}
                    y2={band.y + 1.4}
                  />
                </g>
              )}

              <text
                dominantBaseline="central"
                fill={part.status === "done" ? "rgb(var(--leaf))" : "rgb(var(--ink) / 0.5)"}
                fontSize="6.6"
                fontWeight="500"
                style={{ fontVariantNumeric: "tabular-nums" }}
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
    </svg>
  );
}
