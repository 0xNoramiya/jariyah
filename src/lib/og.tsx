import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import type { PartStatus } from "@/lib/memorial-types";

// Share cards carry a name, dates and the mushaf's progress. They never carry
// Quran text: a preview image is cropped, compressed and forwarded with no care.

export const OG_SIZE = { height: 630, width: 1200 };

const PAPER = "#F7F3EA";
const LEAF = "#FCFAF4";
const INK = "#1F2A2E";
const GOLD = "#B08D57";
const SAGE = "#5F7A68";
const RULE = "#DDD5C3";

const GOLD_DEEP = "#9C7A45";
const GOLD_LIGHT = "#C6A56C";

const font = (file: string) => readFile(join(process.cwd(), "src/assets", file));

const Leaf = ({ parts }: { parts: PartStatus[] }) => (
  <div
    style={{
      backgroundColor: LEAF,
      border: `1px solid ${RULE}`,
      borderRadius: 6,
      display: "flex",
      flexDirection: "column",
      gap: 7,
      height: 430,
      padding: "22px 18px",
      width: 220,
    }}
  >
    {parts.map((status, index) => (
      <div
        key={index}
        style={{
          alignItems: "center",
          backgroundColor: status === "done" ? GOLD : "transparent",
          // The card renderer cannot take an undefined background, so the key is left out instead.
          ...(status === "done"
            ? { backgroundImage: `linear-gradient(${100 + (index % 5) * 9}deg, ${GOLD_LIGHT}, ${GOLD} 45%, ${GOLD_DEEP})` }
            : {}),
          border: `1px solid ${status === "done" ? GOLD : RULE}`,
          borderRadius: 3,
          display: "flex",
          flex: 1,
          padding: "0 12px",
        }}
      >
        {status === "claimed" && <div style={{ backgroundColor: SAGE, display: "flex", height: 2, width: "100%" }} />}
      </div>
    ))}
  </div>
);

export interface CardInput {
  /** Small line above the title. */
  eyebrow: string;
  /** Lines under the title, most important first. */
  lines: string[];
  /** Thirty statuses, juz 1 first. Hizb khatams are folded to juz. */
  parts: PartStatus[];
  title: string;
}

export const renderCard = async ({ eyebrow, lines, parts, title }: CardInput): Promise<ImageResponse> => {
  const [serif, serifExt, sans, sansExt, medallion] = await Promise.all([
    font("plex-serif-400.ttf"),
    font("plex-serif-400-ext.ttf"),
    font("plex-sans-400.ttf"),
    font("plex-sans-400-ext.ttf"),
    font("shamsa-og.png"),
  ]);
  const medallionSrc = `data:image/png;base64,${medallion.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          backgroundColor: PAPER,
          color: INK,
          display: "flex",
          fontFamily: "Plex Sans",
          height: "100%",
          justifyContent: "space-between",
          padding: "0 84px",
          width: "100%",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 560 }}>
          <div style={{ alignItems: "center", color: "#6E7673", display: "flex", fontSize: 26, gap: 16, letterSpacing: 1 }}>
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn by the card renderer, not a browser */}
            <img height={64} src={medallionSrc} width={64} />
            {eyebrow}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Plex Serif",
              fontSize: title.length > 28 ? 58 : 72,
              lineHeight: 1.12,
              marginTop: 22,
            }}
          >
            {title}
          </div>
          {lines.map((line, index) => (
            <div
              key={index}
              style={{
                color: index === 0 ? "#565F5E" : INK,
                display: "flex",
                fontFamily: index === 0 ? "Plex Sans" : "Plex Serif",
                fontSize: index === 0 ? 27 : 34,
                lineHeight: 1.3,
                marginTop: index === 0 ? 22 : 30,
              }}
            >
              {line}
            </div>
          ))}
        </div>

        {/* Right page holds parts 1 to 15, as an Arabic book opens. */}
        <div style={{ display: "flex", gap: 14 }}>
          <Leaf parts={parts.slice(15, 30)} />
          <Leaf parts={parts.slice(0, 15)} />
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { data: serif, name: "Plex Serif", style: "normal", weight: 400 },
        { data: serifExt, name: "Plex Serif", style: "normal", weight: 400 },
        { data: sans, name: "Plex Sans", style: "normal", weight: 400 },
        { data: sansExt, name: "Plex Sans", style: "normal", weight: 400 },
      ],
    },
  );
};

/** Folds hizb parts to thirty juz: done when both halves are, claimed when either is taken. */
export const foldToJuz = (parts: { no: number; status: PartStatus }[]): PartStatus[] => {
  if (parts.length === 30) {
    return parts.map((part) => part.status);
  }

  return Array.from({ length: 30 }, (_, index) => {
    const pair = parts.filter((part) => Math.ceil(part.no / 2) === index + 1).map((part) => part.status);
    if (pair.length > 0 && pair.every((status) => status === "done")) {
      return "done";
    }

    return pair.some((status) => status !== "open") ? "claimed" : "open";
  });
};
