import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import LivingMushaf from "@/components/living-mushaf";
import { Divider, Shamsa } from "@/components/ornament";
import PrintButton from "@/components/print-button";
import { localeOf } from "@/lib/constants";
import { formatGregorian, formatHijri } from "@/lib/dates";
import { getMemorialBySlug, getState, resolveViewer } from "@/lib/memorial";

export const dynamic = "force-dynamic";
export const metadata = { robots: { follow: false, index: false } };

/** A page the family can print or save as a PDF. It carries no Quran text. */
export default async function KeepsakePage({ params }: { params: { slug: string } }) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    notFound();
  }

  const viewer = await resolveViewer(memorial);
  if (!viewer.isOrganiser) {
    notFound();
  }

  const state = await getState(memorial, viewer);
  const t = await getTranslations();
  const format = await getFormatter();
  const locale = localeOf(await getLocale());

  return (
    <main className="mx-auto w-full max-w-[40rem] px-8 py-10 text-center">
      <div className="no-print mb-10 flex items-center justify-between">
        <Link className="btn-quiet -ms-3 text-sm" href={`/m/${memorial.slug}/manage`}>
          {t("app.back")}
        </Link>
        <PrintButton label={t("app.print")} />
      </div>

      <Shamsa className="mx-auto mb-6" size={104} />
      <h1 className="font-serif text-4xl leading-tight">{memorial.nameLatin}</h1>
      {memorial.nameArabic && (
        <p className="mt-3 font-naskh text-3xl leading-relaxed" dir="rtl" lang="ar">
          {memorial.nameArabic}
        </p>
      )}
      <p className="mt-4 text-ink/65">
        {t("memorial.passed", { date: formatGregorian(memorial.passedOn, locale) })} · {formatHijri(memorial.passedOn, locale)}
      </p>
      {memorial.remembrance && <p className="mx-auto mt-4 max-w-[30ch] font-serif text-lg italic">{memorial.remembrance}</p>}

      <Divider className="mt-8" />

      <div className="mx-auto mt-8 max-w-md">
        <LivingMushaf
          label={t("memorial.mushafLabel", {
            claimed: state.counts.claimed,
            done: state.counts.done,
            open: state.counts.open,
            total: state.counts.total,
          })}
          parts={state.parts.map((part) => ({ no: part.no, status: part.status }))}
          unit={state.khatam.unit}
        />
      </div>

      <p className="mt-6 font-serif text-xl">
        {t("memorial.progress", { done: format.number(state.counts.done), total: format.number(state.counts.total) })}
      </p>
      <p className="mt-1 text-ink/65">
        {t("memorial.readers", { count: state.counts.readers })} · {t("memorial.duas", { count: state.counts.duas })}
      </p>
      {state.khatam.completedAt && (
        <p className="mt-1 text-ink/65">
          {t("memorial.completeOn", { date: formatGregorian(state.khatam.completedAt, locale) })} · {formatHijri(state.khatam.completedAt, locale)}
        </p>
      )}

      {state.notes.length > 0 && (
        <section className="mt-12 text-start">
          <h2 className="eyebrow mb-4 text-center">{t("memorial.notesTitle")}</h2>
          <ul className="flex flex-col gap-3">
            {state.notes.map((note) => (
              <li className="break-inside-avoid border-s-2 border-gold/60 ps-4 font-serif leading-relaxed" key={note.id}>
                {note.body}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
