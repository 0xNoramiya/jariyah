import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import QRCode from "qrcode";

import PrintButton from "@/components/print-button";
import { localeOf } from "@/lib/constants";
import { formatGregorian, formatHijri } from "@/lib/dates";
import { appUrl } from "@/lib/env";
import { getMemorialBySlug } from "@/lib/memorial";
import { momentOf, planOfStored } from "@/lib/ramadan";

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
  const plan = memorial.ramadanFirstFast ? planOfStored(memorial.ramadanFirstFast) : null;
  const ramadan = plan && momentOf(plan, new Date(), "UTC").phase !== "after" ? plan : null;
  const qr = await QRCode.toString(url, {
    color: { dark: "#1F2A2E", light: "#0000" },
    errorCorrectionLevel: "M",
    margin: 0,
    type: "svg",
  });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[40rem] flex-col items-center px-4 py-8 text-center print:max-w-none print:p-0">
      <div className="no-print mb-6 flex w-full items-center justify-between px-4">
        <Link className="btn-quiet -ms-3 text-sm" href={`/m/${memorial.slug}/manage`}>
          {t("app.back")}
        </Link>
        <PrintButton label={t("app.print")} />
      </div>

      {/* The frame is close to A4, so the poster fills one printed page. Type is sized from the frame, so the phone preview matches the print. */}
      <div className="relative aspect-[1500/2088] w-full [container-type:inline-size]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a plain image prints; a background would not */}
        <img alt="" aria-hidden className="absolute inset-0 h-full w-full select-none" src="/art/frame.webp" />
        <div className="relative flex h-full flex-col items-center justify-center px-[15%] py-[13%]">
          <p className="font-serif text-[2.7cqw] tracking-wide text-ink/65">
            {t("app.name")}
            {ramadan && ` · ${t("ramadan.label", { year: ramadan.hijriYear })}`}
          </p>
          <h1 className="mt-[6%] font-serif text-[7cqw] leading-tight">{memorial.nameLatin}</h1>
          {memorial.nameArabic && (
            <p className="mt-3 font-naskh text-[5.4cqw] leading-relaxed" dir="rtl" lang="ar">
              {memorial.nameArabic}
            </p>
          )}
          <p className="mt-4 text-[2.6cqw] text-ink/65">
            {formatGregorian(memorial.passedOn, locale)} · {formatHijri(memorial.passedOn, locale)}
          </p>

          <div className="mt-[9%] w-[46%] rounded-2xl border border-rule bg-white p-[4%]" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="mt-[7%] font-serif text-[3.6cqw] leading-snug">{t(ramadan ? "ramadan.posterLine" : "manage.posterLine")}</p>
          <p className="mt-2 text-[2.3cqw] text-ink/65" dir="ltr">
            {url.replace(/^https?:\/\//, "")}
          </p>
        </div>
      </div>
    </main>
  );
}
