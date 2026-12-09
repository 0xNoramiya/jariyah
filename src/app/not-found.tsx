import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations();

  return (
    <main className="mx-auto flex min-h-[60dvh] w-full max-w-page flex-col items-center justify-center px-5 text-center">
      <h1 className="font-serif text-2xl">{t("memorial.notFoundTitle")}</h1>
      <p className="mt-3 max-w-[36ch] text-ink/65">{t("memorial.notFoundBody")}</p>
      <Link className="btn-line mt-8" href="/">
        {t("app.home")}
      </Link>
    </main>
  );
}
