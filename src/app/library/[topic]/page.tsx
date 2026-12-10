import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import LibraryNote from "@/components/library-note";
import PassageCard from "@/components/passage-card";
import { PassagesSkeleton } from "@/components/skeleton";
import { localeOf, type Locale } from "@/lib/constants";
import { loadPassages } from "@/lib/library/passages";
import type { LibraryPassage } from "@/lib/library/shelves";
import { getTopic, sheetFor, type Topic } from "@/lib/library/topics";

export async function generateMetadata({ params }: { params: { topic: string } }): Promise<Metadata> {
  const topic = getTopic(params.topic);
  if (!topic) {
    return {};
  }

  const t = await getTranslations("library");
  return { description: t(`topic_${topic.key}_hint`), title: t(`topic_${topic.key}`) };
}

/** The passages kept for a topic, fetched from the library as the page is read. */
async function Passages({ locale, topic }: { locale: Locale; topic: Topic }) {
  const t = await getTranslations("library");

  let passages: LibraryPassage[] = [];
  try {
    passages = await loadPassages(sheetFor(topic).passages, locale);
  } catch {
    /* The page says the library is not answering. */
  }

  if (passages.length === 0) {
    return (
      <p className="card mt-8 px-4 py-3.5 text-[0.95rem] leading-relaxed" role="status">
        {t("unavailable")}
      </p>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      {passages.map((passage) => (
        <PassageCard key={passage.id} passage={passage} />
      ))}
    </div>
  );
}

export default async function LibraryTopicPage({ params }: { params: { topic: string } }) {
  const topic = getTopic(params.topic);
  if (!topic) {
    notFound();
  }

  const t = await getTranslations();
  const locale = localeOf(await getLocale());

  return (
    <main className="mx-auto w-full max-w-page px-5 pt-5">
      <Link
        className="inline-flex min-h-[2.75rem] items-center gap-2 text-[0.92rem] text-sage underline decoration-sage/30 underline-offset-4"
        href="/library"
      >
        <span aria-hidden className="rtl:-scale-x-100">
          ←
        </span>
        {t("library.back")}
      </Link>

      <h1 className="mt-6 font-serif text-[1.9rem] leading-[1.2]">{t(`library.topic_${topic.key}`)}</h1>
      <p className="mt-3 leading-relaxed text-ink/75">{t(`library.topic_${topic.key}_hint`)}</p>

      <div className="mt-8">
        <LibraryNote />
      </div>

      <Suspense fallback={<PassagesSkeleton label={t("app.loading")} />}>
        <Passages locale={locale} topic={topic} />
      </Suspense>
    </main>
  );
}
