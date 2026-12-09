import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import HeroFilm from "@/components/hero-film";
import LivingMushaf from "@/components/living-mushaf";
import { Divider, StarNumeral } from "@/components/ornament";
import type { PartStatus } from "@/lib/memorial-types";
import { listMemorialsFor } from "@/lib/memorial";
import { readAuth } from "@/lib/session";

export const dynamic = "force-dynamic";

// A fixed, illustrative picture of a khatam part way through.
const SAMPLE_DONE = new Set([1, 2, 3, 4, 6, 7, 9, 11, 12, 15, 16, 18, 21, 24, 27, 29, 30]);
const SAMPLE_CLAIMED = new Set([5, 10, 13, 19, 22, 28]);
const SAMPLE = Array.from({ length: 30 }, (_, index) => {
  const no = index + 1;
  const status: PartStatus = SAMPLE_DONE.has(no) ? "done" : SAMPLE_CLAIMED.has(no) ? "claimed" : "open";
  return { no, status };
});

export default async function HomePage({ searchParams }: { searchParams: { signin?: string } }) {
  const t = await getTranslations();
  const format = await getFormatter();
  const auth = await readAuth();
  const mine = auth ? await listMemorialsFor(auth.sub) : [];

  const steps = [1, 2, 3] as const;
  const cares = [1, 2, 3] as const;

  return (
    <main className="mx-auto w-full max-w-page px-5">
      {/* A quiet room, full width on a phone. The page's paper rises through the bottom of the picture. */}
      <div className="relative -mx-5 h-[21.5rem] overflow-hidden [mask-image:linear-gradient(to_bottom,black_58%,transparent_97%)] sm:mx-0 sm:mt-5 sm:h-[24rem] sm:rounded-t-[10rem]">
        <HeroFilm />
        <div className="relative flex items-center justify-between px-5 pt-4 text-sm text-[#1F2A2E] sm:hidden">
          <span className="font-serif text-base tracking-wide">{t("app.name")}</span>
          {auth ? (
            <a className="btn min-h-[2.75rem] px-3 underline-offset-4 hover:underline" href="/api/auth/logout">
              {t("app.signOut")}
            </a>
          ) : (
            <a className="btn min-h-[2.75rem] px-3 underline-offset-4 hover:underline" href="/api/auth/start?returnTo=/">
              {t("app.signIn")}
            </a>
          )}
        </div>
      </div>

      <div className="-mt-3 mb-6 hidden items-center justify-between text-sm sm:flex">
        <span className="font-serif text-base tracking-wide">{t("app.name")}</span>
        {auth ? (
          <a className="btn-quiet min-h-[2.75rem]" href="/api/auth/logout">
            {t("app.signOut")}
          </a>
        ) : (
          <a className="btn-quiet min-h-[2.75rem]" href="/api/auth/start?returnTo=/">
            {t("app.signIn")}
          </a>
        )}
      </div>

      {searchParams.signin && (
        <p className="card mb-8 px-4 py-3 text-sm" role="status">
          {t(searchParams.signin === "cancelled" ? "home.signinCancelled" : "home.signinFailed")}
        </p>
      )}

      <section className="relative -mt-7 sm:mt-0">
        <h1 className="font-serif text-[2rem] leading-[1.18] sm:text-[2.5rem]">{t("home.title")}</h1>
        <p className="mt-5 text-[1.05rem] leading-relaxed text-ink/75">{t("home.lead")}</p>
        <div className="mt-8 flex flex-col gap-2">
          <Link className="btn-ink" href="/create">
            {t("home.create")}
          </Link>
          <p className="hint text-center">{t("home.createHint")}</p>
        </div>
      </section>

      <Divider className="mt-14" />

      <figure className="mt-10">
        <LivingMushaf introduce label={t("home.sample")} parts={SAMPLE} unit="juz" />
        <figcaption className="mt-3 text-center text-[0.8rem] text-ink/65">{t("home.sample")}</figcaption>
      </figure>

      {mine.length > 0 && (
        <section className="mt-14">
          <h2 className="eyebrow mb-3">{t("home.yours")}</h2>
          <ul className="flex flex-col gap-2">
            {mine.map((memorial) => (
              <li key={memorial.slug}>
                <Link
                  className="card flex min-h-[3.25rem] items-center justify-between px-4 font-serif text-lg hover:border-sage"
                  href={`/m/${memorial.slug}`}
                >
                  {memorial.nameLatin}
                  <span aria-hidden className="text-ink/30 rtl:-scale-x-100">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-16">
        <h2 className="eyebrow mb-6">{t("home.how")}</h2>
        <ol className="flex flex-col gap-6">
          {steps.map((n) => (
            <li className="flex gap-4" key={n}>
              <StarNumeral>{format.number(n)}</StarNumeral>
              <div>
                <h3 className="font-serif text-lg leading-snug">{t(`home.step${n}Title`)}</h3>
                <p className="mt-1 leading-relaxed text-ink/70">{t(`home.step${n}Body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Divider className="mt-16" />

      <section className="mt-14">
        <h2 className="eyebrow mb-5">{t("home.careTitle")}</h2>
        <dl className="flex flex-col divide-y divide-rule border-y border-rule">
          {cares.map((n) => (
            <div className="py-5" key={n}>
              <dt className="font-serif text-lg">{t(`home.care${n}Title`)}</dt>
              <dd className="mt-1 leading-relaxed text-ink/70">{t(`home.care${n}Body`)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
