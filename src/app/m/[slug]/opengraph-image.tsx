import { createTranslator } from "next-intl";

import type { Locale } from "@/lib/constants";
import { formatGregorian, formatHijri } from "@/lib/dates";
import { getMemorialBySlug, getState, resolveViewer } from "@/lib/memorial";
import { foldToJuz, OG_SIZE, renderCard } from "@/lib/og";
import { hijriOf, momentOf } from "@/lib/ramadan";
import english from "@/messages/en.json";

export const dynamic = "force-dynamic";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Jariyah";

// The card is set in a Latin typeface, so right-to-left pages get the English card.
const CARD_LOCALES: readonly Locale[] = ["id", "en", "ms"];

export default async function MemorialCard({ params }: { params: { slug: string } }) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    return renderCard({ eyebrow: "Jariyah", lines: [], parts: Array(30).fill("open"), title: "Jariyah" });
  }

  const state = await getState(memorial, await resolveViewer(memorial));
  const locale = CARD_LOCALES.includes(memorial.locale as Locale) ? (memorial.locale as Locale) : "en";
  const own = (await import(`@/messages/${locale}.json`)).default as Partial<typeof english>;
  const t = createTranslator({
    locale,
    messages: { memorial: { ...english.memorial, ...own.memorial }, ramadan: { ...english.ramadan, ...own.ramadan } },
  });
  const count = [
    t("memorial.progress", { done: state.counts.done, total: state.counts.total }),
    t("memorial.duas", { count: state.counts.duas }),
  ];

  // A Ramadan khatam is drawn at night. Messaging apps keep a preview for days,
  // so it names the month and not the night, which would soon be wrong.
  const now = new Date();
  const moment = state.ramadan ? momentOf(state.ramadan, now, "UTC") : null;
  if (state.ramadan && moment && moment.phase !== "after") {
    return renderCard({
      eyebrow: `Jariyah · ${t("ramadan.label", { year: state.ramadan.hijriYear })}`,
      lines: [t("ramadan.cardLine"), ...count],
      night: moment.phase === "during" ? moment.night : hijriOf(now.toISOString().slice(0, 10)).day,
      parts: foldToJuz(state.parts),
      title: memorial.nameLatin,
    });
  }

  return renderCard({
    eyebrow: "Jariyah",
    lines: [`${formatGregorian(memorial.passedOn, locale)} · ${formatHijri(memorial.passedOn, locale)}`, ...count],
    parts: foldToJuz(state.parts),
    title: memorial.nameLatin,
  });
}
