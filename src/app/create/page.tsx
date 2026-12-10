import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import CreateForm from "@/components/create-form";
import GuestSignIn from "@/components/guest-sign-in";
import { LOCALES, MAX_NAME_LENGTH, isLocale, localeOf, type Locale } from "@/lib/constants";
import { getConfig } from "@/lib/env";
import { isAnnouncementConfigured } from "@/lib/library/announcement";
import { defaultTranslationId, getHizbRanges, getTranslations as getQfTranslations } from "@/lib/qf/content";
import type { TranslationChoice } from "@/lib/qf/types";
import { seasonOf } from "@/lib/ramadan";
import { readAuth } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("create");
  return { robots: { follow: false, index: false }, title: t("title") };
}

interface Search {
  arabic?: string;
  date?: string;
  lang?: string;
  name?: string;
  ramadan?: string;
}

const one = (value: unknown): string => (typeof value === "string" ? value.trim().slice(0, MAX_NAME_LENGTH) : "");

export default async function CreatePage({ searchParams }: { searchParams: Search }) {
  const t = await getTranslations();
  const locale = localeOf(await getLocale());
  const auth = await readAuth();

  // A link may arrive with the name and date already in it, from an assistant
  // or a shared message. They only fill the form: the family still checks them.
  const today = new Date().toISOString().slice(0, 10);
  const prefill = {
    nameArabic: one(searchParams.arabic),
    nameLatin: one(searchParams.name),
    passedOn: /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date ?? "") ? (searchParams.date as string) : "",
  };

  if (!auth) {
    // The way back keeps what the link carried, and the Ramadan choice made on the home page.
    const kept = new URLSearchParams();
    for (const key of ["ramadan", "name", "arabic", "date", "lang"] as const) {
      const value = one(searchParams[key]);
      if (value) {
        kept.set(key, value);
      }
    }

    const here = kept.size > 0 ? `/create?${kept.toString()}` : "/create";
    return (
      <main className="mx-auto w-full max-w-page px-5 pt-5">
        <Link className="font-serif text-base tracking-wide text-ink/70" href="/">
          {t("app.name")}
        </Link>
        <h1 className="mt-12 font-serif text-[1.9rem] leading-tight">{t("create.needSignIn")}</h1>
        <p className="mt-4 leading-relaxed text-ink/75">{t("create.needSignInBody")}</p>
        <a className="btn-ink mt-8 w-full" href={`/api/auth/start?returnTo=${encodeURIComponent(here)}`}>
          {t("app.signIn")}
        </a>
        {getConfig().guestSignIn && (
          <>
            <GuestSignIn className="mt-3" label={t("app.guest")} returnTo={here} />
            <p className="hint mt-4 text-center">{t("create.guestNote")}</p>
          </>
        )}
      </main>
    );
  }

  const season = seasonOf(today);
  let translations: TranslationChoice[] = [];
  const defaults = Object.fromEntries(LOCALES.map((item) => [item, null])) as Record<Locale, number | null>;
  let hizbAvailable = false;

  try {
    translations = (await getQfTranslations()).sort(
      (a, b) => a.language.localeCompare(b.language) || a.name.localeCompare(b.name),
    );
    await Promise.all(
      LOCALES.map(async (item) => {
        defaults[item] = await defaultTranslationId(item);
      }),
    );
    hizbAvailable = (await getHizbRanges()) !== null;
  } catch {
    /* The form still works: Arabic only, one juz each. */
  }

  return (
    <main className="mx-auto w-full max-w-page px-5 pt-5">
      <div className="flex items-center justify-between text-sm">
        <Link className="font-serif text-base tracking-wide text-ink/70" href="/">
          {t("app.name")}
        </Link>
        {auth.name && <span className="text-ink/65">{t("app.signedInAs", { name: auth.name })}</span>}
      </div>
      <h1 className="sr-only">{t("create.title")}</h1>
      <CreateForm
        defaultTranslations={defaults}
        hizbAvailable={hizbAvailable}
        initialLocale={isLocale(searchParams.lang) ? searchParams.lang : locale}
        pasteEnabled={isAnnouncementConfigured()}
        prefill={prefill}
        ramadan={season.season === "none" ? null : season.plan}
        ramadanChosen={searchParams.ramadan === "1"}
        today={today}
        translations={translations}
      />
    </main>
  );
}
