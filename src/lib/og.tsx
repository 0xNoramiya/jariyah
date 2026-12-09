import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import type { PartStatus } from "@/lib/memorial-types";
import { moonOf } from "@/lib/ramadan";

// Share cards carry a name, dates and the mushaf's progress. They never carry
// Quran text: a preview image is cropped, compressed and forwarded with no care.

export const OG_SIZE = { height: 630, width: 1200 };
/** A phone-shaped picture, for a status or story. */
export const STATUS_SIZE = { height: 1920, width: 1080 };

interface Palette {
  gold: string;
  goldDeep: string;
  goldLight: string;
  ink: string;
  leaf: string;
  /** Small text above the title. */
  muted: string;
  paper: string;
  rule: string;
  sage: string;
  /** The first line under the title. */
  soft: string;
}

const DAY: Palette = {
  gold: "#B08D57",
  goldDeep: "#9C7A45",
  goldLight: "#C6A56C",
  ink: "#1F2A2E",
  leaf: "#FCFAF4",
  muted: "#6E7673",
  paper: "#F7F3EA",
  rule: "#DDD5C3",
  sage: "#5F7A68",
  soft: "#565F5E",
};

// The night edition, for a Ramadan khatam.
const NIGHT: Palette = {
  gold: "#C9A566",
  goldDeep: "#A8834A",
  goldLight: "#E2C68A",
  ink: "#F1E9D6",
  leaf: "#141F3D",
  muted: "#D6B478",
  paper: "#0B142C",
  rule: "#33416A",
  sage: "#AAC6B4",
  soft: "#B9BBC2",
};

const asset = (file: string) => readFile(join(process.cwd(), "src/assets", file));
const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;

const fonts = async () => {
  const [serif, serifExt, sans, sansExt] = await Promise.all([
    asset("plex-serif-400.ttf"),
    asset("plex-serif-400-ext.ttf"),
    asset("plex-sans-400.ttf"),
    asset("plex-sans-400-ext.ttf"),
  ]);
  return [
    { data: serif, name: "Plex Serif", style: "normal" as const, weight: 400 as const },
    { data: serifExt, name: "Plex Serif", style: "normal" as const, weight: 400 as const },
    { data: sans, name: "Plex Sans", style: "normal" as const, weight: 400 as const },
    { data: sansExt, name: "Plex Sans", style: "normal" as const, weight: 400 as const },
  ];
};

const Leaf = ({ colors, parts, scale = 1 }: { colors: Palette; parts: PartStatus[]; scale?: number }) => (
  <div
    style={{
      backgroundColor: colors.leaf,
      border: `1px solid ${colors.rule}`,
      borderRadius: 6 * scale,
      display: "flex",
      flexDirection: "column",
      gap: 7 * scale,
      height: 430 * scale,
      padding: `${22 * scale}px ${18 * scale}px`,
      width: 220 * scale,
    }}
  >
    {parts.map((status, index) => (
      <div
        key={index}
        style={{
          alignItems: "center",
          backgroundColor: status === "done" ? colors.gold : "transparent",
          // The card renderer cannot take an undefined background, so the key is left out instead.
          ...(status === "done"
            ? {
                backgroundImage: `linear-gradient(${100 + (index % 5) * 9}deg, ${colors.goldLight}, ${colors.gold} 45%, ${colors.goldDeep})`,
              }
            : {}),
          border: `1px solid ${status === "done" ? colors.gold : colors.rule}`,
          borderRadius: 3 * scale,
          display: "flex",
          flex: 1,
          padding: `0 ${12 * scale}px`,
        }}
      >
        {status === "claimed" && <div style={{ backgroundColor: colors.sage, display: "flex", height: 2 * scale, width: "100%" }} />}
      </div>
    ))}
  </div>
);

/** The open mushaf: the right page holds parts 1 to 15, as an Arabic book opens. */
const Mushaf = ({ colors, parts, scale = 1 }: { colors: Palette; parts: PartStatus[]; scale?: number }) => (
  <div style={{ display: "flex", gap: 14 * scale }}>
    <Leaf colors={colors} parts={parts.slice(15, 30)} scale={scale} />
    <Leaf colors={colors} parts={parts.slice(0, 15)} scale={scale} />
  </div>
);

/** The moon on a night of the month, drawn as the page draws it. */
const MoonMark = ({ night, size }: { night: number; size: number }) => {
  const { lit, waxing } = moonOf(night);
  const shown = Math.min(Math.max(lit, 0.075), 1);
  const r = 20;
  const terminator = (r * Math.abs(1 - 2 * shown)).toFixed(2);
  const limb = `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${terminator} ${r} 0 0 ${shown < 0.5 ? 0 : 1} 0 ${-r}Z`;

  return (
    <svg height={size} viewBox="-24 -24 48 48" width={size}>
      <circle cx="0" cy="0" fill="#1A2647" r={r} stroke="#3B4A75" strokeWidth="0.5" />
      <path d={limb} fill="#F4E8C6" transform={waxing ? "scale(1 1)" : "scale(-1 1)"} />
    </svg>
  );
};

/** A few faint stars, the same on every card. */
const Stars = ({ count, height, width }: { count: number; height: number; width: number }) => {
  let seed = 14481448;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  return (
    <div style={{ display: "flex", height: "100%", left: 0, position: "absolute", top: 0, width: "100%" }}>
      {Array.from({ length: count }, (_, index) => {
        const size = 2 + Math.round(next() * 2);
        return (
          <div
            key={index}
            style={{
              backgroundColor: next() > 0.55 ? "#D6B478" : "#F1E9D6",
              borderRadius: size,
              display: "flex",
              height: size,
              left: Math.round(next() * width),
              opacity: 0.2 + next() * 0.45,
              position: "absolute",
              top: Math.round(next() * height),
              width: size,
            }}
          />
        );
      })}
    </div>
  );
};

export interface CardInput {
  /** Small line above the title. */
  eyebrow: string;
  /** Lines under the title: a quiet line, the count in the serif face, then any quiet lines after it. */
  lines: string[];
  /** Set for a Ramadan khatam: the card is drawn at night, under the moon of this night of the month. */
  night?: number;
  /** Thirty statuses, juz 1 first. Hizb khatams are folded to juz. */
  parts: PartStatus[];
  title: string;
}

export const renderCard = async ({ eyebrow, lines, night, parts, title }: CardInput): Promise<ImageResponse> => {
  const colors = night === undefined ? DAY : NIGHT;
  const [faces, medallion] = await Promise.all([fonts(), asset("shamsa-og.png")]);

  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          backgroundColor: colors.paper,
          color: colors.ink,
          display: "flex",
          fontFamily: "Plex Sans",
          height: "100%",
          justifyContent: "space-between",
          padding: "0 84px",
          position: "relative",
          width: "100%",
        }}
      >
        {night !== undefined && <Stars count={46} height={OG_SIZE.height} width={OG_SIZE.width} />}

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 560 }}>
          <div style={{ alignItems: "center", color: colors.muted, display: "flex", fontSize: 26, gap: 16, letterSpacing: 1 }}>
            {night === undefined ? (
              // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn by the card renderer, not a browser
              <img height={64} src={dataUrl(medallion)} width={64} />
            ) : (
              <MoonMark night={night} size={64} />
            )}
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
                color: index === 1 ? colors.ink : colors.soft,
                display: "flex",
                fontFamily: index === 1 ? "Plex Serif" : "Plex Sans",
                fontSize: index === 1 ? 34 : 27,
                lineHeight: 1.3,
                marginTop: index === 0 ? 22 : index === 1 ? 30 : 8,
              }}
            >
              {line}
            </div>
          ))}
        </div>

        <Mushaf colors={colors} parts={parts} />
      </div>
    ),
    { ...OG_SIZE, fonts: faces },
  );
};

export interface StatusInput {
  /** Where the picture leads, shown small at the foot: the page's address without its scheme. */
  address: string;
  /** "Night 12 of Ramadan 1448". */
  label: string;
  /** Under the name: one quiet line; under the mushaf: the count, then a quiet line. */
  lines: [string, string, string];
  /** The night of the Hijri month, for the moon. */
  moonNight: number;
  parts: PartStatus[];
  title: string;
}

/**
 * Tonight's picture of a Ramadan khatam, shaped for a status or story: the
 * moon, the night's number, the name and the mushaf as it stands. Like every
 * share image, it carries no Quran text.
 */
export const renderStatus = async (
  { address, label, lines, moonNight, parts, title }: StatusInput,
  headers: Record<string, string> = {},
): Promise<ImageResponse> => {
  const colors = NIGHT;
  const [faces, lantern] = await Promise.all([fonts(), asset("lantern-og.png")]);
  const lanternSrc = dataUrl(lantern);

  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          backgroundColor: colors.paper,
          color: colors.ink,
          display: "flex",
          flexDirection: "column",
          fontFamily: "Plex Sans",
          height: "100%",
          padding: "0 84px",
          position: "relative",
          width: "100%",
        }}
      >
        <Stars count={120} height={STATUS_SIZE.height} width={STATUS_SIZE.width} />

        {/* Two lanterns hang from the top edge, as on the page. */}
        {[110, STATUS_SIZE.width - 110 - 105].map((left) => (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn by the card renderer, not a browser
          <img height={290} key={left} src={lanternSrc} style={{ left, position: "absolute", top: 0 }} width={105} />
        ))}

        <div style={{ display: "flex", marginTop: 250 }}>
          <MoonMark night={moonNight} size={176} />
        </div>
        <div style={{ color: colors.muted, display: "flex", fontSize: 42, letterSpacing: 1, marginTop: 40 }}>{label}</div>
        <div
          style={{
            display: "flex",
            fontFamily: "Plex Serif",
            fontSize: title.length > 22 ? 74 : 92,
            justifyContent: "center",
            lineHeight: 1.14,
            marginTop: 30,
            textAlign: "center",
          }}
        >
          {title}
        </div>
        <div style={{ color: colors.soft, display: "flex", fontSize: 36, marginTop: 22, textAlign: "center" }}>{lines[0]}</div>

        <div style={{ display: "flex", marginTop: 64 }}>
          <Mushaf colors={colors} parts={parts} scale={1.5} />
        </div>

        <div style={{ display: "flex", fontFamily: "Plex Serif", fontSize: 46, marginTop: 56, textAlign: "center" }}>{lines[1]}</div>
        <div style={{ color: colors.soft, display: "flex", fontSize: 34, marginTop: 10, textAlign: "center" }}>{lines[2]}</div>

        <div
          style={{
            alignItems: "center",
            bottom: 150,
            color: colors.soft,
            display: "flex",
            flexDirection: "column",
            left: 0,
            position: "absolute",
            width: "100%",
          }}
        >
          <div style={{ color: colors.ink, display: "flex", fontFamily: "Plex Serif", fontSize: 40, letterSpacing: 1 }}>Jariyah</div>
          <div style={{ display: "flex", fontSize: 30, marginTop: 8 }}>{address}</div>
        </div>
      </div>
    ),
    { ...STATUS_SIZE, fonts: faces, headers },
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
