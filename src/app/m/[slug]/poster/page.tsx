import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import QRCode from "qrcode";

import PrintButton from "@/components/print-button";
import { localeOf } from "@/lib/constants";
import { formatGregorian, formatHijri } from "@/lib/dates";
import { appUrl } from "@/lib/env";
import { getMemorialBySlug } from "@/lib/memorial";

export const dynamic = "force-dynamic";
export const metadata = { robots: { follow: false, index: false } };

/** A plain A4 poster with a QR code, for a masjid notice board. */
export default async function PosterPage({ params }: { params: { slug: string } }) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    notFound();
  }

  const t = await getTranslations();
  const locale = localeOf(await getLocale());
  const url = appUrl(`/m/${memorial.slug}`);
  const qr = await QRCode.toString(url, {
    color: { dark: "#1F2A2E", light: "#0000" },
    errorCorrectionLevel: "M",
    margin: 0,
    type: "svg",
  });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[40rem] flex-col items-center px-8 py-10 text-center">
      <div className="no-print mb-10 flex w-full items-center justify-between">
        <Link className="btn-quiet -ms-3 text-sm" href={`/m/${memorial.slug}/manage`}>
          {t("app.back")}
        </Link>
        <PrintButton label={t("app.print")} />
      </div>

      <p className="font-serif text-lg tracking-wide text-ink/65">{t("app.name")}</p>
      <h1 className="mt-10 font-serif text-5xl leading-tight">{memorial.nameLatin}</h1>
      {memorial.nameArabic && (
        <p className="mt-4 font-naskh text-4xl leading-relaxed" dir="rtl" lang="ar">
          {memorial.nameArabic}
        </p>
      )}
      <p className="mt-6 text-lg text-ink/65">
        {formatGregorian(memorial.passedOn, locale)} · {formatHijri(memorial.passedOn, locale)}
      </p>

      <div className="mt-14 w-64 max-w-full rounded-3xl border border-rule bg-white p-6" dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="mt-8 font-serif text-2xl">{t("manage.posterLine")}</p>
      <p className="mt-3 text-base text-ink/65" dir="ltr">
        {url.replace(/^https?:\/\//, "")}
      </p>
    </main>
  );
}
