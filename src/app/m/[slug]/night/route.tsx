import { NextRequest } from "next/server";
import { createTranslator } from "next-intl";

import type { Locale } from "@/lib/constants";
import { appUrl } from "@/lib/env";
import { getMemorialBySlug, getState, resolveViewer } from "@/lib/memorial";
import { foldToJuz, renderStatus } from "@/lib/og";
import { hijriOf, momentOf } from "@/lib/ramadan";
import english from "@/messages/en.json";

export const dynamic = "force-dynamic";

// The picture is set in a Latin typeface, so right-to-left pages get the English one.
const CARD_LOCALES: readonly Locale[] = ["id", "en", "ms"];

const zoneOf = (value: string | null): string => {
  try {
    return value ? new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone : "UTC";
  } catch {
    return "UTC";
  }
};

/**
 * Tonight's picture of a Ramadan khatam, for a status or story. It shows the
 * night, the name and the mushaf as it stands, and no Quran text.
 */
export async function GET(request: NextRequest, { params }: { params: { slug: string } }) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    return new Response(null, { status: 404 });
  }

  const state = await getState(memorial, await resolveViewer(memorial));
  const plan = state.ramadan;
  if (!plan) {
    return new Response(null, { status: 404 });
  }

  const locale = CARD_LOCALES.includes(memorial.locale as Locale) ? (memorial.locale as Locale) : "en";
  const own = (await import(`@/messages/${locale}.json`)).default as Partial<typeof english>;
  const t = createTranslator({
    locale,
    messages: { memorial: { ...english.memorial, ...own.memorial }, ramadan: { ...english.ramadan, ...own.ramadan } },
  });

  const now = new Date();
  const moment = momentOf(plan, now, zoneOf(request.nextUrl.searchParams.get("tz")));
  const label =
    moment.phase === "during"
      ? t(moment.isNight ? "ramadan.night" : "ramadan.day", { n: moment.night, year: plan.hijriYear })
      : t("ramadan.label", { year: plan.hijriYear });

  return renderStatus(
    {
      address: appUrl(`/m/${memorial.slug}`).replace(/^https?:\/\//, ""),
      label,
      lines: [
        moment.phase === "before" ? t("ramadan.before", { days: moment.daysUntil }) : t("ramadan.cardLine"),
        t("memorial.progress", { done: state.counts.done, total: state.counts.total }),
        t("memorial.duas", { count: state.counts.duas }),
      ],
      moonNight: moment.phase === "during" ? moment.night : hijriOf(now.toISOString().slice(0, 10)).day,
      parts: foldToJuz(state.parts),
      title: memorial.nameLatin,
    },
    // The picture changes with every part read, so it is never kept.
    { "Cache-Control": "no-store", "Content-Disposition": 'inline; filename="jariyah-ramadan.png"' },
  );
}
