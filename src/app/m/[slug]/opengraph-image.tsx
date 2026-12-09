import { createTranslator } from "next-intl";

import type { Locale } from "@/lib/constants";
import { formatGregorian, formatHijri } from "@/lib/dates";
import { getMemorialBySlug, getState, resolveViewer } from "@/lib/memorial";
import { foldToJuz, OG_SIZE, renderCard } from "@/lib/og";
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
    messages: { memorial: { ...english.memorial, ...own.memorial } },
    namespace: "memorial",
  });

  return renderCard({
    eyebrow: "Jariyah",
    lines: [
      `${formatGregorian(memorial.passedOn, locale)} · ${formatHijri(memorial.passedOn, locale)}`,
      `${t("progress", { done: state.counts.done, total: state.counts.total })}, ${t("duas", { count: state.counts.duas })}`,
    ],
    parts: foldToJuz(state.parts),
    title: memorial.nameLatin,
  });
}
