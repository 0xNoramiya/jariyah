import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import DuaScreen from "@/components/dua-screen";
import { DuaSkeleton } from "@/components/skeleton";
import { getMemorialBySlug, getState, resolveViewer } from "@/lib/memorial";
import { getDuaVerses } from "@/lib/qf/content";
import type { DuaVerse } from "@/lib/qf/types";
import { chapterNamesForViewer, viewerTranslationId } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata = { robots: { follow: false, index: false } };

export default async function DuaPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { credited?: string; finished?: string };
}) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    notFound();
  }

  const t = await getTranslations("app");

  return (
    <Suspense fallback={<DuaSkeleton label={t("loading")} />}>
      <DuaBody finishedParam={searchParams.finished} justCredited={searchParams.credited === "1"} memorial={memorial} />
    </Suspense>
  );
}

type Memorial = NonNullable<Awaited<ReturnType<typeof getMemorialBySlug>>>;

async function DuaBody({
  finishedParam,
  justCredited,
  memorial,
}: {
  finishedParam?: string;
  justCredited: boolean;
  memorial: Memorial;
}) {
  const viewer = await resolveViewer(memorial);
  const [state, translationId, chapters] = await Promise.all([
    getState(memorial, viewer),
    viewerTranslationId(memorial),
    chapterNamesForViewer(),
  ]);

  let duas: DuaVerse[] = [];
  try {
    duas = await getDuaVerses(translationId);
  } catch {
    duas = [];
  }

  // Only say "you have finished" to the reader who did finish that part.
  const finishedNo = Number.parseInt(finishedParam ?? "", 10);
  const finished = state.parts.find((part) => part.no === finishedNo && part.mine && part.status === "done");
  const t = await getTranslations();
  const format = await getFormatter();

  return (
    <DuaScreen
      chapters={chapters}
      closed={state.status === "closed"}
      credited={Boolean(finished) && justCredited}
      duas={duas}
      finishedLabel={finished ? t(`units.${state.khatam.unit}`, { n: format.number(finished.no) }) : null}
      name={memorial.nameLatin}
      slug={memorial.slug}
    />
  );
}
