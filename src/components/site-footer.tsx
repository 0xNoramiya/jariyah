import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import LanguageSwitcher from "@/components/language-switcher";
import { localeOf } from "@/lib/constants";

export default async function SiteFooter() {
  const t = await getTranslations("app");
  const locale = localeOf(await getLocale());

  return (
    <footer className="no-print mx-auto w-full max-w-page px-5 pb-10 pt-14">
      <div className="flex flex-col gap-4 border-t border-rule pt-6 text-[0.8rem] text-ink/65">
        <LanguageSwitcher current={locale} label={t("language")} largeTextLabel={t("largeText")} />
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          <Link className="underline decoration-ink/20 underline-offset-4 hover:decoration-ink/50" href="/library">
            {t("library")}
          </Link>
          <a
            className="underline decoration-ink/20 underline-offset-4 hover:decoration-ink/50"
            href="https://quran.foundation"
            rel="noreferrer"
            target="_blank"
          >
            {t("credit")}
          </a>
        </p>
      </div>
    </footer>
  );
}
