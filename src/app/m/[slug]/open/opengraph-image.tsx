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

const CARD_LOCALES: readonly Locale[] = ["id", "en", "ms"];

/** The card sent with a reminder that parts are still open. */
export default async function OpenPartsCard({ params }: { params: { slug: string } }) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    return renderCard({ eyebrow: "Jariyah", lines: [], parts: Array(30).fill("open"), title: "Jariyah" });
  }

  const state = await getState(memorial, await resolveViewer(memorial));
  const locale = CARD_LOCALES.includes(memorial.locale as Locale) ? (memorial.locale as Locale) : "en";
  const own = (await import(`@/messages/${locale}.json`)).default as Partial<typeof english>;
  const t = createTranslator({
    locale,
    messages: { manage: { ...english.manage, ...own.manage } },
    namespace: "manage",
  });

  return renderCard({
    eyebrow: "Jariyah",
    lines: [
      `${formatGregorian(memorial.passedOn, locale)} · ${formatHijri(memorial.passedOn, locale)}`,
      t("partsOpen", { count: state.counts.open }),
    ],
    parts: foldToJuz(state.parts),
    title: memorial.nameLatin,
  });
}
