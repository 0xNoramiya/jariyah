import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import HeroFilm from "@/components/hero-film";
import LivingMushaf from "@/components/living-mushaf";
import Moon from "@/components/moon";
import { Divider, StarNumeral } from "@/components/ornament";
import type { PartStatus } from "@/lib/memorial-types";
import { listMemorialsFor } from "@/lib/memorial";
import { hijriOf, seasonOf } from "@/lib/ramadan";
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

  // In the weeks before Ramadan, and through it, the page leads with a khatam read over its nights.
  const today = new Date().toISOString().slice(0, 10);
  const { daysUntil, plan, season } = seasonOf(today);
  const ramadan = season !== "none";
  const account = auth ? (
    <a className="btn min-h-[2.75rem] px-3 underline-offset-4 hover:underline" href="/api/auth/logout">
      {t("app.signOut")}
    </a>
  ) : (
    <a className="btn min-h-[2.75rem] px-3 underline-offset-4 hover:underline" href="/api/auth/start?returnTo=/">
      {t("app.signIn")}
    </a>
  );
  const signinNote = searchParams.signin && (
    <p className="card mb-8 px-4 py-3 text-sm" role="status">
      {t(searchParams.signin === "cancelled" ? "home.signinCancelled" : "home.signinFailed")}
    </p>
  );

  return (
    <main className="mx-auto w-full max-w-page px-5">
      {ramadan ? (
        <>
          {/* The same quiet room, at night. The picture sinks into a painted sky that carries the words. */}
          <div className="night relative -mx-5 overflow-hidden rounded-b-[2rem] sm:mx-0 sm:mt-5 sm:rounded-[2rem]">
            <div className="relative h-[19.5rem] [mask-image:linear-gradient(to_bottom,black_52%,transparent_96%)] sm:h-[21rem]">
              <HeroFilm night />
            </div>
            <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-4 text-sm">
              <span className="font-serif text-base tracking-wide">{t("app.name")}</span>
              {account}
            </div>

            <section className="relative -mt-14 px-5 pb-9">
              <p className="flex items-center gap-2.5 text-[0.82rem] text-ink/75">
                <Moon night={hijriOf(today).day} size={26} />
                <span>
                  <span className="text-gold">{t("ramadan.homeEyebrow", { year: plan.hijriYear })}</span>
                  {season === "approach" && (
                    <>
                      <span aria-hidden className="mx-2 text-ink/30">
                        ·
                      </span>
                      {t("ramadan.homeApproach", { days: daysUntil })}
                    </>
                  )}
                </span>
              </p>
              <h1 className="mt-4 font-serif text-[2rem] leading-[1.18] sm:text-[2.4rem]">{t("ramadan.homeTitle")}</h1>
              <p className="mt-5 text-[1.05rem] leading-relaxed text-ink/80">{t("ramadan.homeLead")}</p>
              <div className="mt-8 flex flex-col gap-2">
                <Link className="btn-ink" href="/create?ramadan=1">
                  {t("ramadan.homeCreate")}
                </Link>
                <p className="hint text-center">{t("home.createHint")}</p>
              </div>
            </section>
          </div>

          <p className="mt-5 text-center">
            <Link
              className="inline-flex min-h-[2.75rem] items-center text-[0.92rem] text-sage underline decoration-sage/30 underline-offset-4"
              href="/create"
            >
              {t("ramadan.homeOrdinary")}
            </Link>
          </p>
          {signinNote && <div className="mt-4">{signinNote}</div>}
        </>
      ) : (
        <>
          {/* A quiet room, full width on a phone. The page's paper rises through the bottom of the picture. */}
          <div className="relative -mx-5 h-[21.5rem] overflow-hidden [mask-image:linear-gradient(to_bottom,black_58%,transparent_97%)] sm:mx-0 sm:mt-5 sm:h-[24rem] sm:rounded-t-[10rem]">
            <HeroFilm />
            <div className="relative flex items-center justify-between px-5 pt-4 text-sm text-[#1F2A2E] sm:hidden">
              <span className="font-serif text-base tracking-wide">{t("app.name")}</span>
              {account}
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

          {signinNote}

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
        </>
      )}

      <Divider className={ramadan ? "mt-10" : "mt-14"} />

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
                <h3 className="font-serif text-lg leading-snug">
                  {ramadan && n !== 3 ? t(`ramadan.step${n}Title`) : t(`home.step${n}Title`)}
                </h3>
                <p className="mt-1 leading-relaxed text-ink/70">
                  {ramadan && n !== 3 ? t(`ramadan.step${n}Body`) : t(`home.step${n}Body`)}
                </p>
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
              <dd className="mt-1 leading-relaxed text-ink/70">
                {t(`home.care${n}Body`)}
                {n === 1 && (
                  <Link
                    className="mt-1 flex min-h-[2.75rem] items-center text-[0.92rem] text-sage underline decoration-sage/30 underline-offset-4"
                    href="/library"
                  >
                    {t("home.careLibrary")}
                  </Link>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
