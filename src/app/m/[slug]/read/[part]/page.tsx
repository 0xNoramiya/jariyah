import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import JuzReader from "@/components/juz-reader";
import { ReaderSkeleton } from "@/components/skeleton";
import { getMemorialBySlug, getProgress, getState, resolveViewer } from "@/lib/memorial";
import { getBasmalah, getPartPages } from "@/lib/qf/content";
import { juzOfPart } from "@/lib/qf/structure";
import { chapterNamesForViewer, viewerTranslationId } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata = { robots: { follow: false, index: false } };

export default async function ReadPage({
  params,
  searchParams,
}: {
  params: { part: string; slug: string };
  searchParams: { mode?: string };
}) {
  const memorial = await getMemorialBySlug(params.slug);
  const partNo = Number.parseInt(params.part, 10);
  if (!memorial) {
    notFound();
  }

  const viewer = await resolveViewer(memorial);
  const state = await getState(memorial, viewer);
  const part = state.parts.find((item) => item.no === partNo);
  if (!part) {
    notFound();
  }

  // Reading is for the person holding the part; anyone may listen.
  const mode = searchParams.mode === "listen" ? "listen" : "read";
  if (mode === "read" && !(part.mine && part.status === "claimed")) {
    redirect(`/m/${memorial.slug}`);
  }

  const t = await getTranslations("app");

  return (
    <Suspense fallback={<ReaderSkeleton label={t("loading")} />}>
      <ReaderBody
        memorial={memorial}
        mode={mode}
        partNo={partNo}
        signedIn={state.viewer.signedIn}
        unit={state.khatam.unit}
        verseFrom={part.verseFrom}
        verseTo={part.verseTo}
        viewer={viewer}
      />
    </Suspense>
  );
}

type Memorial = NonNullable<Awaited<ReturnType<typeof getMemorialBySlug>>>;
type State = Awaited<ReturnType<typeof getState>>;

/** Everything that waits on Quran Foundation, so the page above can answer at once. */
async function ReaderBody({
  memorial,
  mode,
  partNo,
  signedIn,
  unit,
  verseFrom,
  verseTo,
  viewer,
}: {
  memorial: Memorial;
  mode: "listen" | "read";
  partNo: number;
  signedIn: boolean;
  unit: State["khatam"]["unit"];
  verseFrom: State["parts"][number]["verseFrom"];
  verseTo: State["parts"][number]["verseTo"];
  viewer: Awaited<ReturnType<typeof resolveViewer>>;
}) {
  const t = await getTranslations();
  const format = await getFormatter();
  const partLabel = t(`units.${unit}`, { n: format.number(partNo) });

  const pages = await getPartPages(unit, partNo);
  if (!pages.available) {
    return (
      <main className="mx-auto flex min-h-[60dvh] w-full max-w-page flex-col items-center justify-center px-5 text-center">
        <h1 className="font-serif text-2xl">{partLabel}</h1>
        <p className="mt-3 max-w-[38ch] text-ink/65">{t("reader.unavailable")}</p>
        <Link className="btn-line mt-8" href={`/m/${memorial.slug}`}>
          {t("app.back")}
        </Link>
      </main>
    );
  }

  const [translationId, chapters, basmalah, saved] = await Promise.all([
    viewerTranslationId(memorial),
    chapterNamesForViewer(),
    getBasmalah(),
    mode === "read" ? getProgress(memorial, partNo, viewer) : Promise.resolve(null),
  ]);

  const startPage =
    saved?.lastPage && saved.lastPage >= pages.pageFrom && saved.lastPage <= pages.pageTo
      ? saved.lastPage
      : pages.pageFrom;

  return (
    <JuzReader
      basmalah={basmalah}
      chapters={chapters}
      juz={juzOfPart(unit, partNo)}
      mode={mode}
      pageFrom={pages.pageFrom}
      pageTo={pages.pageTo}
      partLabel={mode === "listen" ? `${partLabel} · ${t("reader.listening")}` : partLabel}
      partNo={partNo}
      signedIn={signedIn}
      slug={memorial.slug}
      startPage={startPage}
      translationId={translationId}
      verseFrom={verseFrom}
      verseTo={verseTo}
    />
  );
}
