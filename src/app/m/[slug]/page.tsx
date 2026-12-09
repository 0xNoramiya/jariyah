import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import MemorialView from "@/components/memorial-view";
import { getMemorialBySlug, getState, resolveViewer } from "@/lib/memorial";
import { chapterNamesForViewer } from "@/lib/viewer";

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

  const viewer = await resolveViewer(memorial);
  const [state, chapters] = await Promise.all([getState(memorial, viewer), chapterNamesForViewer()]);

  return <MemorialView chapters={chapters} initial={state} />;
}
