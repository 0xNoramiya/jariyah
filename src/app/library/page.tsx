import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import LibraryAsk from "@/components/library-ask";
import LibraryNote from "@/components/library-note";
import { Divider } from "@/components/ornament";
import { isLookupConfigured } from "@/lib/library/agent";
import { TOPICS } from "@/lib/library/topics";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("library");
  return { description: t("lead"), title: t("title") };
}

export default async function LibraryPage() {
  const t = await getTranslations();

  return (
    <main className="mx-auto w-full max-w-page px-5 pt-5">
      <Link className="inline-flex min-h-[2.75rem] items-center font-serif text-base tracking-wide text-ink/70" href="/">
        {t("app.name")}
      </Link>

      <h1 className="mt-8 font-serif text-[2rem] leading-[1.18]">{t("library.title")}</h1>
      <p className="mt-4 text-[1.05rem] leading-relaxed text-ink/75">{t("library.lead")}</p>

      <section className="mt-10">
        <h2 className="eyebrow mb-3">{t("library.topicsTitle")}</h2>
        <ul className="flex flex-col gap-2">
          {TOPICS.map((topic) => (
            <li key={topic.key}>
              <Link
                className="card flex min-h-[4.25rem] items-center justify-between gap-4 px-4 py-3 transition-colors duration-150 hover:border-sage"
                href={`/library/${topic.slug}`}
              >
                <span>
                  <span className="block font-serif text-lg leading-snug">{t(`library.topic_${topic.key}`)}</span>
                  <span className="mt-0.5 block text-[0.85rem] leading-snug text-ink/65">
                    {t(`library.topic_${topic.key}_hint`)}
                  </span>
                </span>
                <span aria-hidden className="text-ink/30 rtl:-scale-x-100">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {isLookupConfigured() && (
        <>
          <Divider className="mt-14" />
          <section className="mt-12">
            <h2 className="font-serif text-2xl leading-snug">{t("library.askTitle")}</h2>
            <p className="mb-6 mt-3 leading-relaxed text-ink/75">{t("library.askLead")}</p>
            <LibraryAsk />
          </section>
        </>
      )}

      <div className="mt-12">
        <LibraryNote />
      </div>
    </main>
  );
}
