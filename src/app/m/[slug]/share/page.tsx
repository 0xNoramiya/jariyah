import { notFound } from "next/navigation";
import { createTranslator } from "next-intl";
import { getLocale } from "next-intl/server";

import ShareBox from "@/components/share-box";
import { intlTag, LOCALES, localeOf, type Locale } from "@/lib/constants";
import { appUrl } from "@/lib/env";
import { getMemorialBySlug, getState, resolveViewer } from "@/lib/memorial";

export const dynamic = "force-dynamic";
export const metadata = { robots: { follow: false, index: false } };

type ShareMessages = { share: { text: string; textOpen: string } };

export default async function SharePage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { new?: string };
}) {
  const memorial = await getMemorialBySlug(params.slug);
  if (!memorial) {
    notFound();
  }

  const state = await getState(memorial, await resolveViewer(memorial));
  const url = appUrl(`/m/${memorial.slug}`);
  const english = (await import("@/messages/en.json")).default as ShareMessages;

  const texts = {} as Record<Locale, { invite: string; open: string }>;
  for (const locale of LOCALES) {
    const own = (await import(`@/messages/${locale}.json`)).default as Partial<ShareMessages>;
    const t = createTranslator({
      locale: intlTag(locale),
      messages: { share: { ...english.share, ...own.share } },
      namespace: "share",
    });
    texts[locale] = {
      invite: t("text", { name: memorial.nameLatin, url }),
      open: t("textOpen", { name: memorial.nameLatin, open: state.counts.open, url: `${url}/open` }),
    };
  }

  const current = localeOf(await getLocale());

  return (
    <ShareBox
      fresh={searchParams.new === "1"}
      initialLocale={LOCALES.includes(memorial.locale as Locale) ? (memorial.locale as Locale) : current}
      openCount={state.counts.open}
      slug={memorial.slug}
      texts={texts}
      url={url}
    />
  );
}
