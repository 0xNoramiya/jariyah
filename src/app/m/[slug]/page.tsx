import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import MemorialView from "@/components/memorial-view";
import { MemorialSkeleton } from "@/components/skeleton";
import { getMemorialBySlug, getState, resolveViewer } from "@/lib/memorial";
import { chapterNamesForViewer, viewerTranslationId } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    return { robots: { follow: false, index: false } };
  }

  const t = await getTranslations("home");
  return {
    description: t("lead"),
    // Memorial pages are unlisted: reachable by link, never indexed.
    robots: { follow: false, index: false },
    title: memorial.nameLatin,
  };
}

export default async function MemorialPage({ params }: { params: { slug: string } }) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    notFound();
  }

  const t = await getTranslations("app");

  return (
    <Suspense fallback={<MemorialSkeleton label={t("loading")} />}>
      <MemorialBody memorial={memorial} />
    </Suspense>
  );
}

type Memorial = NonNullable<Awaited<ReturnType<typeof getMemorialBySlug>>>;

async function MemorialBody({ memorial }: { memorial: Memorial }) {
  const viewer = await resolveViewer(memorial);
  const [state, chapters, translationId] = await Promise.all([
    getState(memorial, viewer),
    chapterNamesForViewer(),
    viewerTranslationId(memorial),
  ]);

  return <MemorialView chapters={chapters} initial={state} now={new Date().toISOString()} translationId={translationId} />;
}
