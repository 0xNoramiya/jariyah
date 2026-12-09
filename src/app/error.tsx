"use client";

import { useTranslations } from "next-intl";

/** Shown when a page fails to load, for example when the connection or a service drops. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("app");

  return (
    <main className="mx-auto flex min-h-[60dvh] w-full max-w-page flex-col items-center justify-center px-5 text-center">
      <p className="max-w-[32ch] font-serif text-xl leading-snug" role="alert">
        {t("error")}
      </p>
      <button className="btn-ink mt-8" onClick={reset} type="button">
        {t("retry")}
      </button>
      {/* A full page load, in case the failure left the app itself in a bad state. */}
      <a className="btn-quiet mt-2" href="/">
        {t("home")}
      </a>
    </main>
  );
}
